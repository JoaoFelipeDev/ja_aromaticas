create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'rascunho' check (status in ('rascunho', 'enviado', 'aceito', 'convertido', 'recusado')),
  company_name text not null default '',
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  cnpj text not null default '',
  address_line text not null default '',
  address_number text not null default '',
  complement text,
  neighborhood text not null default '',
  city text not null default '',
  state text not null default '',
  zip text not null default '',
  note text,
  shipping_cost integer not null default 0 check (shipping_cost >= 0),
  shipping_carrier text,
  discount integer not null default 0 check (discount >= 0),
  subtotal integer not null default 0 check (subtotal >= 0),
  total integer not null default 0 check (total >= 0),
  valid_until date,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  name text not null,
  unit_price integer not null check (unit_price >= 0),
  qty integer not null check (qty > 0),
  sort_order integer not null default 0
);

create index if not exists quotes_created_idx on public.quotes (created_at desc);
create index if not exists quote_items_quote_id_idx on public.quote_items (quote_id);

alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;

grant select, insert, update, delete on public.quotes to authenticated;
grant select, insert, update, delete on public.quote_items to authenticated;

drop policy if exists quotes_admin_all on public.quotes;
create policy quotes_admin_all on public.quotes
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists quote_items_admin_all on public.quote_items;
create policy quote_items_admin_all on public.quote_items
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create or replace function public.convert_quote(p_quote_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_item public.quote_items%rowtype;
  v_product public.products%rowtype;
  v_order uuid;
  v_email text;
  v_doc text;
  v_zip text;
  v_phone text;
begin
  if not private.is_admin() then
    raise exception 'not authorized';
  end if;

  select * into v_quote from public.quotes where id = p_quote_id for update;
  if not found then
    raise exception 'orçamento não encontrado';
  end if;
  if v_quote.status not in ('enviado', 'aceito') then
    raise exception 'só orçamento enviado ou aceito vira pedido';
  end if;
  if v_quote.order_id is not null then
    return v_quote.order_id;
  end if;

  v_email := lower(trim(v_quote.email));
  v_doc := regexp_replace(coalesce(v_quote.cnpj, ''), '\D', '', 'g');
  v_zip := regexp_replace(coalesce(v_quote.zip, ''), '\D', '', 'g');
  v_phone := regexp_replace(coalesce(v_quote.phone, ''), '\D', '', 'g');

  if length(trim(v_quote.company_name)) = 0
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(v_phone) < 10
    or (length(v_doc) <> 11 and length(v_doc) <> 14)
    or length(trim(v_quote.address_line)) = 0
    or length(trim(v_quote.address_number)) = 0
    or length(trim(v_quote.neighborhood)) = 0
    or length(trim(v_quote.city)) = 0
    or length(trim(v_quote.state)) <> 2
    or length(v_zip) <> 8
  then
    raise exception 'dados incompletos para gerar o pedido';
  end if;

  if not exists (select 1 from public.quote_items where quote_id = v_quote.id) then
    raise exception 'inclua ao menos um item';
  end if;

  for v_item in select * from public.quote_items where quote_id = v_quote.id order by sort_order
  loop
    if v_item.product_id is null then
      raise exception 'item sem produto';
    end if;
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then
      raise exception 'produto indisponível: %', v_item.name;
    end if;
    if v_product.stock < v_item.qty then
      raise exception 'sem estoque: %', v_item.name;
    end if;
    update public.products set stock = stock - v_item.qty where id = v_product.id;
  end loop;

  insert into public.orders (
    user_id, status, subtotal, freight_free, shipping_cost, shipping_carrier, total, discount,
    customer_name, email, cpf, phone,
    address_line, address_number, complement, neighborhood, city, state, zip
  ) values (
    null,
    'aguardando_pagamento',
    v_quote.subtotal,
    v_quote.shipping_cost = 0,
    v_quote.shipping_cost,
    v_quote.shipping_carrier,
    v_quote.total,
    v_quote.discount,
    trim(coalesce(nullif(v_quote.contact_name, ''), v_quote.company_name)),
    v_email,
    v_doc,
    v_phone,
    trim(v_quote.address_line),
    trim(v_quote.address_number),
    nullif(trim(coalesce(v_quote.complement, '')), ''),
    trim(v_quote.neighborhood),
    trim(v_quote.city),
    upper(trim(v_quote.state)),
    v_zip
  )
  returning id into v_order;

  insert into public.order_items (order_id, product_id, name, unit_price, qty, unit_cost)
  select
    v_order,
    coalesce(qi.product_id, p.id),
    qi.name,
    qi.unit_price,
    qi.qty,
    coalesce(p.production_cost, 0)
  from public.quote_items as qi
  left join public.products as p on p.id = qi.product_id
  where qi.quote_id = v_quote.id;

  insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
  select
    qi.product_id,
    -qi.qty,
    'venda',
    'order',
    v_order::text,
    coalesce(p.production_cost, 0),
    'Orçamento'
  from public.quote_items as qi
  left join public.products as p on p.id = qi.product_id
  where qi.quote_id = v_quote.id and qi.product_id is not null;

  update public.quotes
  set status = 'convertido', order_id = v_order, updated_at = now()
  where id = v_quote.id;

  return v_order;
end;
$$;

revoke all on function public.convert_quote(uuid) from public, anon;
grant execute on function public.convert_quote(uuid) to authenticated;
