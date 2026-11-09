create table if not exists public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  kind text not null check (kind in ('caixa', 'banco', 'carteira_digital')),
  opening_balance numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.financial_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  type text not null check (type in ('receita', 'despesa')),
  active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('receita', 'despesa')),
  status text not null check (status in ('pendente', 'liquidado', 'cancelado')),
  description text not null,
  category_id uuid not null references public.financial_categories (id),
  account_id uuid references public.financial_accounts (id),
  amount numeric(12,2) not null check (amount >= 0),
  due_date date not null default current_date,
  paid_at date,
  source_type text not null check (source_type in ('pedido', 'compra', 'gasto', 'manual')),
  source_id text not null default (gen_random_uuid())::text,
  note text,
  attachment_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_entries_source_key unique (source_type, source_id),
  constraint financial_entries_paid_when_settled check (status <> 'liquidado' or paid_at is not null)
);

create index if not exists financial_entries_due_idx on public.financial_entries (due_date desc);
create index if not exists financial_entries_paid_idx on public.financial_entries (paid_at desc);
create index if not exists financial_entries_status_idx on public.financial_entries (status);
create index if not exists financial_entries_account_idx on public.financial_entries (account_id);
create index if not exists financial_entries_category_idx on public.financial_entries (category_id);
create index if not exists financial_entries_type_idx on public.financial_entries (type);

insert into public.financial_accounts (name, slug, kind) values
  ('Caixa', 'caixa', 'caixa'),
  ('Mercado Pago', 'mercado_pago', 'carteira_digital'),
  ('Banco', 'banco', 'banco')
on conflict (slug) do nothing;

insert into public.financial_categories (name, slug, type, sort_order) values
  ('Vendas', 'vendas', 'receita', 10),
  ('Orçamentos B2B', 'orcamentos_b2b', 'receita', 20),
  ('Outras receitas', 'outras_receitas', 'receita', 30),
  ('Insumos', 'insumos', 'despesa', 40),
  ('Marketing', 'marketing', 'despesa', 50),
  ('Frete', 'frete', 'despesa', 60),
  ('Taxas', 'taxas', 'despesa', 70),
  ('Equipamento', 'equipamento', 'despesa', 80),
  ('Outros', 'outros', 'despesa', 90)
on conflict (slug) do nothing;

create or replace function private.financial_account_id(p_slug text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id from public.financial_accounts where slug = p_slug limit 1;
$$;

create or replace function private.financial_category_id(p_slug text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id from public.financial_categories where slug = p_slug limit 1;
$$;

create or replace function private.order_entry_status(p_status text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_status = 'cancelado' then 'cancelado'
    when p_status in ('pago', 'em_separacao', 'enviado', 'entregue') then 'liquidado'
    else 'pendente'
  end;
$$;

create or replace function private.sync_order_financial_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_category uuid;
  v_account uuid;
  v_paid date;
  v_due date;
  v_existing public.financial_entries%rowtype;
begin
  if tg_op = 'DELETE' then
    delete from public.financial_entries
    where source_type = 'pedido' and source_id = old.id::text;
    return old;
  end if;

  v_status := private.order_entry_status(new.status);
  v_due := (new.created_at at time zone 'America/Sao_Paulo')::date;
  v_category := private.financial_category_id(
    case
      when exists (select 1 from public.quotes q where q.order_id = new.id) then 'orcamentos_b2b'
      else 'vendas'
    end
  );

  select * into v_existing
  from public.financial_entries
  where source_type = 'pedido' and source_id = new.id::text;

  if v_status = 'liquidado' then
    v_paid := coalesce(v_existing.paid_at, v_due);
    v_account := coalesce(v_existing.account_id, private.financial_account_id('mercado_pago'));
  else
    v_paid := null;
    v_account := null;
  end if;

  insert into public.financial_entries (
    type, status, description, category_id, account_id, amount,
    due_date, paid_at, source_type, source_id, updated_at
  ) values (
    'receita',
    v_status,
    'Pedido de ' || coalesce(nullif(trim(new.customer_name), ''), 'cliente'),
    v_category,
    v_account,
    round(new.total::numeric, 2),
    v_due,
    v_paid,
    'pedido',
    new.id::text,
    now()
  )
  on conflict (source_type, source_id) do update set
    status = excluded.status,
    description = excluded.description,
    category_id = excluded.category_id,
    account_id = excluded.account_id,
    amount = excluded.amount,
    due_date = excluded.due_date,
    paid_at = excluded.paid_at,
    updated_at = now();

  return new;
end;
$$;

create or replace function private.sync_quote_order_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.order_id is not null then
    update public.financial_entries
    set
      category_id = private.financial_category_id('orcamentos_b2b'),
      updated_at = now()
    where source_type = 'pedido' and source_id = new.order_id::text;
  end if;
  return new;
end;
$$;

create or replace function private.sync_purchase_financial_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if tg_op = 'DELETE' then
    delete from public.financial_entries
    where source_type = 'compra' and source_id = old.id::text;
    return old;
  end if;

  select name into v_name from public.supplies where id = new.supply_id;

  insert into public.financial_entries (
    type, status, description, category_id, account_id, amount,
    due_date, paid_at, source_type, source_id, note, updated_at
  ) values (
    'despesa',
    'liquidado',
    'Compra: ' || coalesce(v_name, 'insumo') || coalesce(' — ' || nullif(trim(coalesce(new.supplier, '')), ''), ''),
    private.financial_category_id('insumos'),
    private.financial_account_id('banco'),
    round(new.total_cost::numeric, 2),
    new.purchased_at,
    new.purchased_at,
    'compra',
    new.id::text,
    new.note,
    now()
  )
  on conflict (source_type, source_id) do update set
    description = excluded.description,
    amount = excluded.amount,
    due_date = excluded.due_date,
    paid_at = excluded.paid_at,
    note = excluded.note,
    updated_at = now();

  return new;
end;
$$;

create or replace function private.sync_expense_financial_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.financial_entries
    where source_type = 'gasto' and source_id = old.id::text;
    return old;
  end if;

  v_category := coalesce(
    private.financial_category_id(new.category),
    private.financial_category_id('outros')
  );

  insert into public.financial_entries (
    type, status, description, category_id, account_id, amount,
    due_date, paid_at, source_type, source_id, updated_at
  ) values (
    'despesa',
    'liquidado',
    new.description,
    v_category,
    private.financial_account_id('banco'),
    round(new.amount::numeric, 2),
    new.spent_at,
    new.spent_at,
    'gasto',
    new.id::text,
    now()
  )
  on conflict (source_type, source_id) do update set
    description = excluded.description,
    category_id = excluded.category_id,
    amount = excluded.amount,
    due_date = excluded.due_date,
    paid_at = excluded.paid_at,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists financial_sync_orders on public.orders;
create trigger financial_sync_orders
  after insert or delete or update of status, total, customer_name
  on public.orders
  for each row execute function private.sync_order_financial_entry();

drop trigger if exists financial_sync_quotes on public.quotes;
create trigger financial_sync_quotes
  after insert or update of order_id
  on public.quotes
  for each row execute function private.sync_quote_order_category();

drop trigger if exists financial_sync_purchases on public.purchases;
create trigger financial_sync_purchases
  after insert or delete or update of total_cost, supplier, note, purchased_at, supply_id
  on public.purchases
  for each row execute function private.sync_purchase_financial_entry();

drop trigger if exists financial_sync_expenses on public.expenses;
create trigger financial_sync_expenses
  after insert or delete or update of description, category, amount, spent_at
  on public.expenses
  for each row execute function private.sync_expense_financial_entry();

insert into public.financial_entries (
  type, status, description, category_id, account_id, amount,
  due_date, paid_at, source_type, source_id
)
select
  'receita',
  private.order_entry_status(o.status),
  'Pedido de ' || coalesce(nullif(trim(o.customer_name), ''), 'cliente'),
  private.financial_category_id(
    case
      when exists (select 1 from public.quotes q where q.order_id = o.id) then 'orcamentos_b2b'
      else 'vendas'
    end
  ),
  case
    when private.order_entry_status(o.status) = 'liquidado' then private.financial_account_id('mercado_pago')
    else null
  end,
  round(o.total::numeric, 2),
  (o.created_at at time zone 'America/Sao_Paulo')::date,
  case
    when private.order_entry_status(o.status) = 'liquidado'
      then (o.created_at at time zone 'America/Sao_Paulo')::date
    else null
  end,
  'pedido',
  o.id::text
from public.orders o
on conflict (source_type, source_id) do nothing;

insert into public.financial_entries (
  type, status, description, category_id, account_id, amount,
  due_date, paid_at, source_type, source_id, note
)
select
  'despesa',
  'liquidado',
  'Compra: ' || coalesce(s.name, 'insumo') || coalesce(' — ' || nullif(trim(coalesce(p.supplier, '')), ''), ''),
  private.financial_category_id('insumos'),
  private.financial_account_id('banco'),
  round(p.total_cost::numeric, 2),
  p.purchased_at,
  p.purchased_at,
  'compra',
  p.id::text,
  p.note
from public.purchases p
left join public.supplies s on s.id = p.supply_id
on conflict (source_type, source_id) do nothing;

insert into public.financial_entries (
  type, status, description, category_id, account_id, amount,
  due_date, paid_at, source_type, source_id
)
select
  'despesa',
  'liquidado',
  e.description,
  coalesce(private.financial_category_id(e.category), private.financial_category_id('outros')),
  private.financial_account_id('banco'),
  round(e.amount::numeric, 2),
  e.spent_at,
  e.spent_at,
  'gasto',
  e.id::text
from public.expenses e
on conflict (source_type, source_id) do nothing;

alter table public.financial_accounts enable row level security;
alter table public.financial_categories enable row level security;
alter table public.financial_entries enable row level security;

grant select, insert, update, delete on public.financial_accounts to authenticated;
grant select, insert, update, delete on public.financial_categories to authenticated;
grant select, insert, update, delete on public.financial_entries to authenticated;

drop policy if exists financial_accounts_admin on public.financial_accounts;
create policy financial_accounts_admin on public.financial_accounts
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists financial_categories_admin on public.financial_categories;
create policy financial_categories_admin on public.financial_categories
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists financial_entries_admin on public.financial_entries;
create policy financial_entries_admin on public.financial_entries
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'financeiro',
  'financeiro',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists financeiro_admin_select on storage.objects;
create policy financeiro_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'financeiro' and private.is_admin());

drop policy if exists financeiro_admin_insert on storage.objects;
create policy financeiro_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'financeiro' and private.is_admin());

drop policy if exists financeiro_admin_update on storage.objects;
create policy financeiro_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'financeiro' and private.is_admin())
  with check (bucket_id = 'financeiro' and private.is_admin());

drop policy if exists financeiro_admin_delete on storage.objects;
create policy financeiro_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'financeiro' and private.is_admin());
