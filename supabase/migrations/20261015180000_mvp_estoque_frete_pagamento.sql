alter table public.products
  add column if not exists stock integer not null default 20 check (stock >= 0),
  add column if not exists category text not null default 'velas'
    check (category in ('velas', 'difusores', 'home-spray', 'kits')),
  add column if not exists scent text
    check (scent is null or scent in ('florais', 'amadeirados', 'citricos', 'gourmand', 'frescos')),
  add column if not exists description text not null default '',
  add column if not exists burn_hours integer check (burn_hours is null or burn_hours > 0);

create index if not exists products_category_idx on public.products (category);
create index if not exists products_scent_idx on public.products (scent);

update public.products set
  stock = 20,
  category = case id
    when 'lotus' then 'difusores'
    when 'linho' then 'home-spray'
    when 'kit' then 'kits'
    else 'velas'
  end,
  scent = case id
    when 'ambar' then 'gourmand'
    when 'algodao' then 'florais'
    when 'sandalo' then 'amadeirados'
    when 'fig' then 'amadeirados'
    when 'lavanda' then 'florais'
    when 'citrus' then 'citricos'
    when 'lotus' then 'florais'
    when 'linho' then 'frescos'
    when 'kit' then 'gourmand'
    else scent
  end,
  burn_hours = case
    when id = 'sandalo' then 60
    when id in ('lotus', 'linho', 'kit') then null
    else 40
  end,
  description = case id
    when 'ambar' then 'Uma vela gourmand de âmbar quente, baunilha e fava tonka. Vertida à mão em cera vegetal, com pavio de algodão e queima limpa para noites lentas em casa.'
    when 'algodao' then 'Flor de algodão, almíscar branco e íris. Um floral limpo e luminoso, pensado para quartos e roupas de cama.'
    when 'sandalo' then 'A criação assinatura da casa: pimenta rosa na saída, coração de couro macio e fundo cremoso de sândalo. 60 horas de queima em vidro fosco com tampa dourada.'
    when 'fig' then 'Figo verde, cedro e folhas. Um amadeirado fresco, entre o jardim e a madeira recém-cortada.'
    when 'lavanda' then 'Lavanda, alecrim e camomila. Um ritual de descanso, para o fim do dia e o silêncio da casa.'
    when 'citrus' then 'Verbena, limão siciliano e bergamota. Cítrico vibrante para manhãs e espaços de trabalho.'
    when 'lotus' then 'Difusor de flor de lótus e chá branco. Perfume contínuo, sem chama, para salas e hall de entrada.'
    when 'linho' then 'Home spray de linho limpo, algodão e brisa. Renova tecidos e ambientes em um gesto.'
    when 'kit' then 'Três mini velas em caixa rígida, papel de seda e laço dourado. Pronto para presentear, com cartão escrito à mão.'
    else description
  end;

alter table public.orders
  add column if not exists shipping_cost integer not null default 0 check (shipping_cost >= 0),
  add column if not exists total integer not null default 0 check (total >= 0),
  add column if not exists payment_id text,
  add column if not exists payment_method text,
  add column if not exists payment_url text,
  add column if not exists pix_qr text,
  add column if not exists pix_copy text,
  add column if not exists tracking_code text;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in (
    'aguardando_pagamento',
    'pago',
    'em_separacao',
    'enviado',
    'entregue',
    'cancelado'
  ));

update public.orders set total = subtotal where total = 0;

create table if not exists public.shipping_rates (
  state char(2) primary key,
  cost integer not null check (cost >= 0),
  days_min smallint not null check (days_min > 0),
  days_max smallint not null check (days_max >= days_min)
);

alter table public.shipping_rates enable row level security;
grant select on public.shipping_rates to anon, authenticated;

drop policy if exists shipping_rates_public_read on public.shipping_rates;
create policy shipping_rates_public_read
  on public.shipping_rates
  for select
  to anon, authenticated
  using (true);

insert into public.shipping_rates (state, cost, days_min, days_max) values
  ('SP', 19, 3, 7), ('RJ', 19, 3, 8), ('MG', 22, 4, 9), ('ES', 22, 4, 9),
  ('PR', 24, 4, 9), ('SC', 24, 4, 9), ('RS', 24, 5, 10),
  ('DF', 29, 5, 10), ('GO', 29, 5, 11), ('MS', 29, 5, 11), ('MT', 32, 6, 12),
  ('BA', 34, 6, 12), ('SE', 34, 6, 12), ('AL', 34, 6, 12), ('PE', 34, 6, 12),
  ('PB', 34, 7, 13), ('RN', 34, 7, 13), ('CE', 34, 7, 13), ('PI', 36, 7, 14), ('MA', 36, 7, 14),
  ('TO', 39, 8, 15), ('PA', 39, 8, 16), ('AP', 42, 9, 18), ('AM', 42, 9, 18),
  ('RR', 42, 9, 18), ('AC', 42, 9, 18), ('RO', 39, 8, 16)
on conflict (state) do update set
  cost = excluded.cost,
  days_min = excluded.days_min,
  days_max = excluded.days_max;

create or replace function private.shipping_cost(p_state text, p_subtotal integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when p_subtotal >= 299 then 0
    else coalesce((
      select cost from public.shipping_rates where state = upper(trim(p_state))
    ), 39)
  end;
$$;

revoke all on function private.shipping_cost(text, integer) from public, anon, authenticated;

create or replace function private.place_order(
  p_user uuid,
  p_customer_name text,
  p_phone text,
  p_address_line text,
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
begin
  if p_user is null then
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
    customer_name, phone, address_line, city, state, zip
  ) values (
    p_user,
    'aguardando_pagamento',
    v_subtotal,
    v_shipping = 0,
    v_shipping,
    v_subtotal + v_shipping,
    trim(p_customer_name),
    trim(p_phone),
    trim(p_address_line),
    trim(p_city),
    upper(trim(p_state)),
    regexp_replace(p_zip, '\D', '', 'g')
  )
  returning id into v_order;

  insert into public.order_items (order_id, product_id, name, unit_price, qty)
  select v_order, p.id, p.name, p.price, (item.value ->> 'qty')::integer
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item.value ->> 'product_id';

  delete from public.cart_items where user_id = p_user;

  update public.profiles
  set full_name = trim(p_customer_name), phone = trim(p_phone)
  where id = p_user;

  return v_order;
end;
$$;

revoke all on function private.place_order(uuid, text, text, text, text, text, text, jsonb) from public, anon, authenticated;

drop function if exists public.create_order(text, text, text, text, text, text, jsonb);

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
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  return private.place_order(
    auth.uid(),
    p_customer_name, p_phone, p_address_line, p_city, p_state, p_zip, p_items
  );
end;
$$;

revoke all on function public.create_order(text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_order(text, text, text, text, text, text, jsonb) to authenticated;

create or replace function private.restore_order_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from 'cancelado' and new.status = 'cancelado' then
    update public.products as p
    set stock = p.stock + i.qty
    from public.order_items as i
    where i.order_id = new.id and p.id = i.product_id;
  end if;
  return new;
end;
$$;

revoke all on function private.restore_order_stock() from public, anon, authenticated;

drop trigger if exists on_order_cancelled on public.orders;
create trigger on_order_cancelled
  after update of status on public.orders
  for each row execute function private.restore_order_stock();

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
  o.phone,
  o.address_line,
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
