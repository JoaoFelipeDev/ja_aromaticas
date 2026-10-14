create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

create table public.products (
  id text primary key,
  name text not null,
  note text not null,
  price integer not null check (price >= 0),
  old_price integer check (old_price is null or old_price >= 0),
  badge text check (badge is null or badge in ('Novo', 'Mais vendido')),
  rating smallint not null check (rating between 1 and 5),
  image_path text not null,
  hover_image_path text not null,
  sort_order integer not null default 0,
  active boolean not null default true
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id),
  qty integer not null check (qty > 0),
  unique (user_id, product_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'aguardando_pagamento' check (status in ('aguardando_pagamento', 'cancelado')),
  subtotal integer not null check (subtotal >= 0),
  freight_free boolean not null,
  customer_name text not null,
  phone text not null,
  address_line text not null,
  city text not null,
  state text not null,
  zip text not null,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id text not null references public.products (id),
  name text not null,
  unit_price integer not null check (unit_price >= 0),
  qty integer not null check (qty > 0)
);

create index cart_items_user_id_idx on public.cart_items (user_id);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);

alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

grant select on public.products to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select, insert on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;

create policy products_public_read
  on public.products
  for select
  to anon, authenticated
  using (active = true);

create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy cart_items_own
  on public.cart_items
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy orders_select_own
  on public.orders
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy orders_insert_own
  on public.orders
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy order_items_select_own
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = (select auth.uid())
    )
  );

create policy order_items_insert_own
  on public.order_items
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = (select auth.uid())
    )
  );

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function public.create_order(
  p_customer_name text,
  p_phone text,
  p_address_line text,
  p_city text,
  p_state text,
  p_zip text,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order uuid;
  v_count integer;
  v_subtotal integer;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_customer_name is null or length(trim(p_customer_name)) = 0
    or p_phone is null or length(trim(p_phone)) < 8
    or p_address_line is null or length(trim(p_address_line)) = 0
    or p_city is null or length(trim(p_city)) = 0
    or p_state is null or length(trim(p_state)) <> 2
    or p_zip is null or length(regexp_replace(p_zip, '\D', '', 'g')) <> 8
    or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
  then
    raise exception 'dados incompletos';
  end if;

  if (
    select count(distinct item ->> 'product_id')
    from jsonb_array_elements(p_items) as item
  ) <> jsonb_array_length(p_items) then
    raise exception 'produto repetido';
  end if;

  select count(*) into v_count
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item ->> 'product_id' and p.active
  where coalesce((item ->> 'qty')::integer, 0) between 1 and 99;

  if v_count <> jsonb_array_length(p_items) then
    raise exception 'produto indisponível';
  end if;

  select coalesce(sum(p.price * (item ->> 'qty')::integer), 0) into v_subtotal
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item ->> 'product_id' and p.active;

  insert into public.orders (
    user_id, status, subtotal, freight_free,
    customer_name, phone, address_line, city, state, zip
  ) values (
    v_uid,
    'aguardando_pagamento',
    v_subtotal,
    v_subtotal >= 299,
    trim(p_customer_name),
    trim(p_phone),
    trim(p_address_line),
    trim(p_city),
    upper(trim(p_state)),
    trim(p_zip)
  )
  returning id into v_order;

  insert into public.order_items (order_id, product_id, name, unit_price, qty)
  select v_order, p.id, p.name, p.price, (item ->> 'qty')::integer
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item ->> 'product_id' and p.active;

  delete from public.cart_items where user_id = v_uid;

  update public.profiles
  set full_name = trim(p_customer_name), phone = trim(p_phone)
  where id = v_uid;

  return v_order;
end;
$$;

revoke all on function public.create_order(text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_order(text, text, text, text, text, text, jsonb) to authenticated;

insert into storage.buckets (id, name, public)
values ('produtos', 'produtos', true);

create policy produtos_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'produtos');

insert into public.products (id, name, note, price, old_price, badge, rating, image_path, hover_image_path, sort_order)
values
  ('ambar', 'Vela Âmbar & Baunilha', 'Âmbar quente, baunilha, fava tonka', 129, null, 'Mais vendido', 5, 'hero-1.jpg', 'p1.jpg', 0),
  ('algodao', 'Vela Flor de Algodão', 'Algodão, almíscar branco, íris', 119, null, 'Novo', 5, 'p2.jpg', 'life-1.jpg', 1),
  ('sandalo', 'Vela Sândalo Noir', 'Sândalo, couro, pimenta rosa', 149, null, null, 4, 'p5.jpg', 'hero-1.jpg', 2),
  ('fig', 'Vela Fig & Cedro', 'Figo verde, cedro, folhas', 139, null, null, 5, 'p1.jpg', 'life-2.jpg', 3),
  ('lavanda', 'Vela Lavanda do Campo', 'Lavanda, alecrim, camomila', 109, null, null, 5, 'life-1.jpg', 'p2.jpg', 4),
  ('citrus', 'Vela Citrus Verbena', 'Verbena, limão siciliano, bergamota', 99, null, 'Novo', 4, 'p5.jpg', 'life-1.jpg', 5),
  ('lotus', 'Difusor de Ambiente Lótus', 'Flor de lótus, chá branco', 159, null, null, 5, 'p3.jpg', 'p5.jpg', 6),
  ('linho', 'Home Spray Linho Fresco', 'Linho limpo, algodão, brisa', 79, null, null, 4, 'p3.jpg', 'life-2.jpg', 7),
  ('kit', 'Kit Presente Essencial', '3 mini velas + caixa presente', 249, 299, 'Mais vendido', 5, 'p4.jpg', 'p2.jpg', 8);
