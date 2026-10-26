alter table public.orders
  alter column user_id drop not null;

alter table public.orders
  add column if not exists email text,
  add column if not exists cpf text,
  add column if not exists address_number text,
  add column if not exists complement text,
  add column if not exists neighborhood text,
  add column if not exists access_token uuid not null default gen_random_uuid();

alter table public.orders drop constraint if exists orders_guest_contact_check;
alter table public.orders add constraint orders_guest_contact_check
  check (user_id is not null or (email is not null and cpf is not null));

create unique index if not exists orders_access_token_idx on public.orders (access_token);

drop view if exists public.orders_board;

drop function if exists public.create_order(text, text, text, text, text, text, jsonb);
drop function if exists public.create_guest_order(text, text, text, text, text, text, text, text, text, text, jsonb);
drop function if exists private.place_order(uuid, text, text, text, text, text, text, jsonb);
drop function if exists private.place_order(uuid, text, text, text, text, text, text, text, text, text, text, text, jsonb);

create or replace function private.place_order(
  p_user uuid,
  p_customer_name text,
  p_email text,
  p_cpf text,
  p_phone text,
  p_address_line text,
  p_address_number text,
  p_complement text,
  p_neighborhood text,
  p_city text,
  p_state text,
  p_zip text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_subtotal integer := 0;
  v_shipping integer;
  v_seen text[] := '{}';
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_zip text := regexp_replace(coalesce(p_zip, ''), '\D', '', 'g');
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if p_customer_name is null or length(trim(p_customer_name)) = 0
    or v_email is null or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(v_cpf) <> 11
    or p_phone is null or length(regexp_replace(p_phone, '\D', '', 'g')) < 10
    or p_address_line is null or length(trim(p_address_line)) = 0
    or p_address_number is null or length(trim(p_address_number)) = 0
    or p_neighborhood is null or length(trim(p_neighborhood)) = 0
    or p_city is null or length(trim(p_city)) = 0
    or p_state is null or length(trim(p_state)) <> 2
    or length(v_zip) <> 8
    or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
  then
    raise exception 'dados incompletos';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 0);
    if v_qty < 1 or v_qty > 99 then
      raise exception 'produto indisponível';
    end if;
    if (v_item ->> 'product_id') = any (v_seen) then
      raise exception 'produto repetido';
    end if;
    v_seen := array_append(v_seen, v_item ->> 'product_id');

    select * into v_product
    from public.products
    where id = v_item ->> 'product_id' and active
    for update;

    if not found then
      raise exception 'produto indisponível';
    end if;
    if v_product.stock < v_qty then
      raise exception 'sem estoque';
    end if;

    update public.products
    set stock = stock - v_qty
    where id = v_product.id;

    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  v_shipping := private.shipping_cost(p_state, v_subtotal);

  insert into public.orders (
    user_id, status, subtotal, freight_free, shipping_cost, total,
    customer_name, email, cpf, phone,
    address_line, address_number, complement, neighborhood, city, state, zip
  ) values (
    p_user,
    'aguardando_pagamento',
    v_subtotal,
    v_shipping = 0,
    v_shipping,
    v_subtotal + v_shipping,
    trim(p_customer_name),
    v_email,
    v_cpf,
    regexp_replace(p_phone, '\D', '', 'g'),
    trim(p_address_line),
    trim(p_address_number),
    nullif(trim(coalesce(p_complement, '')), ''),
    trim(p_neighborhood),
    trim(p_city),
    upper(trim(p_state)),
    v_zip
  )
  returning id into v_order;

  insert into public.order_items (order_id, product_id, name, unit_price, qty)
  select v_order, p.id, p.name, p.price, (item.value ->> 'qty')::integer
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item.value ->> 'product_id';

  if p_user is not null then
    delete from public.cart_items where user_id = p_user;
    update public.profiles
    set full_name = trim(p_customer_name), phone = regexp_replace(p_phone, '\D', '', 'g')
    where id = p_user;
  end if;

  return v_order;
end;
$$;

revoke all on function private.place_order(uuid, text, text, text, text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.create_order(
  p_customer_name text,
  p_cpf text,
  p_phone text,
  p_address_line text,
  p_address_number text,
  p_complement text,
  p_neighborhood text,
  p_city text,
  p_state text,
  p_zip text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select u.email into v_email from auth.users as u where u.id = auth.uid();
  return private.place_order(
    auth.uid(),
    p_customer_name, v_email, p_cpf, p_phone,
    p_address_line, p_address_number, p_complement, p_neighborhood,
    p_city, p_state, p_zip, p_items
  );
end;
$$;

revoke all on function public.create_order(text, text, text, text, text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_order(text, text, text, text, text, text, text, text, text, text, jsonb) to authenticated;

create or replace function public.create_guest_order(
  p_customer_name text,
  p_email text,
  p_cpf text,
  p_phone text,
  p_address_line text,
  p_address_number text,
  p_complement text,
  p_neighborhood text,
  p_city text,
  p_state text,
  p_zip text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  return private.place_order(
    null,
    p_customer_name, p_email, p_cpf, p_phone,
    p_address_line, p_address_number, p_complement, p_neighborhood,
    p_city, p_state, p_zip, p_items
  );
end;
$$;

revoke all on function public.create_guest_order(text, text, text, text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_guest_order(text, text, text, text, text, text, text, text, text, text, text, jsonb) to service_role;

create or replace view public.orders_board
with (security_invoker = true)
as
select
  o.id,
  o.created_at,
  o.status,
  o.subtotal,
  o.shipping_cost,
  o.total,
  o.freight_free,
  o.customer_name,
  o.email,
  o.cpf,
  o.phone,
  o.address_line,
  o.address_number,
  o.complement,
  o.neighborhood,
  o.city,
  o.state,
  o.zip,
  o.payment_id,
  o.payment_method,
  o.tracking_code,
  o.user_id
from public.orders o
order by o.created_at desc;

revoke all on public.orders_board from anon, authenticated;
