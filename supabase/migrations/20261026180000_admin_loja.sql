create or replace function private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create or replace function public.claim_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if exists (
    select 1 from auth.users
    where coalesce(raw_app_meta_data ->> 'role', '') = 'admin'
  ) then
    return false;
  end if;
  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
  where id = auth.uid();
  return true;
end;
$$;

revoke all on function public.claim_admin() from public, anon;
grant execute on function public.claim_admin() to authenticated;

alter table public.products
  add column if not exists production_cost numeric(12,2) not null default 0,
  add column if not exists min_stock integer not null default 3;

alter table public.order_items
  add column if not exists unit_cost numeric(12,2) not null default 0;

alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists discount integer not null default 0 check (discount >= 0);

create table if not exists public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  product_id text references public.products (id) on delete set null,
  supply_id uuid,
  qty numeric(12,3) not null,
  kind text not null check (kind in ('compra', 'venda', 'producao', 'ajuste', 'cancelamento')),
  ref_type text,
  ref_id text,
  unit_cost numeric(12,4) not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.supplies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('cera', 'essencia', 'pavio', 'vidro', 'embalagem', 'outro')),
  unit_type text not null check (unit_type in ('UN', 'ML', 'G', 'KG')),
  purchase_price numeric(12,2) not null default 0,
  package_quantity numeric(12,3) not null default 1 check (package_quantity > 0),
  unit_cost numeric(12,4) generated always as (purchase_price / nullif(package_quantity, 0)) stored,
  stock_quantity numeric(12,3) not null default 0,
  min_stock numeric(12,3) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.stock_moves
  drop constraint if exists stock_moves_supply_id_fkey;
alter table public.stock_moves
  add constraint stock_moves_supply_id_fkey
  foreign key (supply_id) references public.supplies (id) on delete set null;

create table if not exists public.product_recipes (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  supply_id uuid not null references public.supplies (id) on delete restrict,
  quantity_used numeric(12,3) not null check (quantity_used > 0),
  unique (product_id, supply_id)
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  supply_id uuid not null references public.supplies (id) on delete restrict,
  packages numeric(12,3) not null check (packages > 0),
  total_cost numeric(12,2) not null check (total_cost >= 0),
  supplier text,
  note text,
  purchased_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  category text not null check (category in ('marketing', 'frete', 'taxas', 'equipamento', 'outros')),
  amount numeric(12,2) not null check (amount >= 0),
  spent_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('percentual', 'valor_fixo', 'frete_gratis')),
  value integer not null default 0 check (value >= 0),
  min_subtotal integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses integer,
  uses integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.site_content (
  id text primary key,
  title text not null default '',
  description text not null default '',
  body jsonb not null default '[]'::jsonb
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  text text not null,
  active boolean not null default true,
  sort_order integer not null default 0
);

create index if not exists stock_moves_created_idx on public.stock_moves (created_at desc);
create index if not exists stock_moves_product_idx on public.stock_moves (product_id);
create index if not exists purchases_date_idx on public.purchases (purchased_at desc);
create index if not exists expenses_date_idx on public.expenses (spent_at desc);
create index if not exists coupons_code_idx on public.coupons (code);

alter table public.stock_moves enable row level security;
alter table public.supplies enable row level security;
alter table public.product_recipes enable row level security;
alter table public.purchases enable row level security;
alter table public.expenses enable row level security;
alter table public.coupons enable row level security;
alter table public.site_settings enable row level security;
alter table public.site_content enable row level security;
alter table public.testimonials enable row level security;

grant select, insert, update, delete on public.products to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select, update on public.shipping_rates to authenticated;
grant select, insert on public.stock_moves to authenticated;
grant select, insert, update, delete on public.supplies to authenticated;
grant select, insert, update, delete on public.product_recipes to authenticated;
grant select, insert, delete on public.purchases to authenticated;
grant select, insert, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
grant select on public.testimonials to anon, authenticated;
grant insert, update, delete on public.testimonials to authenticated;

drop policy if exists products_admin_all on public.products;
create policy products_admin_all on public.products
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists orders_admin_select on public.orders;
create policy orders_admin_select on public.orders
  for select to authenticated
  using (private.is_admin());

drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists order_items_admin_select on public.order_items;
create policy order_items_admin_select on public.order_items
  for select to authenticated
  using (private.is_admin());

drop policy if exists shipping_rates_admin_write on public.shipping_rates;
create policy shipping_rates_admin_write on public.shipping_rates
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists stock_moves_admin on public.stock_moves;
create policy stock_moves_admin on public.stock_moves
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists supplies_admin on public.supplies;
create policy supplies_admin on public.supplies
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists product_recipes_admin on public.product_recipes;
create policy product_recipes_admin on public.product_recipes
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists purchases_admin on public.purchases;
create policy purchases_admin on public.purchases
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists expenses_admin on public.expenses;
create policy expenses_admin on public.expenses
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists coupons_admin on public.coupons;
create policy coupons_admin on public.coupons
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists site_settings_admin_write on public.site_settings;
create policy site_settings_admin_write on public.site_settings
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists site_content_public_read on public.site_content;
create policy site_content_public_read on public.site_content
  for select to anon, authenticated
  using (true);

drop policy if exists site_content_admin_write on public.site_content;
create policy site_content_admin_write on public.site_content
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated
  using (active = true);

drop policy if exists testimonials_admin on public.testimonials;
create policy testimonials_admin on public.testimonials
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists produtos_admin_insert on storage.objects;
create policy produtos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'produtos' and private.is_admin());

drop policy if exists produtos_admin_update on storage.objects;
create policy produtos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'produtos' and private.is_admin())
  with check (bucket_id = 'produtos' and private.is_admin());

drop policy if exists produtos_admin_delete on storage.objects;
create policy produtos_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'produtos' and private.is_admin());

insert into public.site_settings (key, value) values
  ('company', '{"name":"JS Aromas","legalName":"JS Aromas","email":"contato@jsaromas.com.br","whatsapp":"5511999999999","whatsappDisplay":"(11) 99999-9999","instagram":"https://instagram.com/_js_aromas_","instagramHandle":"@_js_aromas_","address":"Brasil","cnpj":"Informado na nota fiscal"}'::jsonb),
  ('announcement', '"Frete grátis acima de R$ 299 • Parcele em até 6x"'::jsonb),
  ('free_shipping_from', '299'::jsonb),
  ('mp_fee_percent', '4'::jsonb),
  ('hero', '{"title":"A arte de perfumar momentos","subtitle":"Velas de perfumaria artesanal, envoltas em ouro e afeto."}'::jsonb)
on conflict (key) do nothing;

insert into public.site_content (id, title, description, body) values
  ('sobre', 'Sobre nós', 'JS Aromas: velas artesanais de cera vegetal e pavio de algodão.', '["A JS Aromas nasce do ofício lento: cera vegetal, pavio de algodão e essências escolhidas para transformar a casa em ritual.","Vertemos em pequenos lotes, à mão, para que cada vela chegue com o mesmo cuidado com que foi feita."]'),
  ('processo', 'Nosso processo', 'Como as velas JS Aromas são feitas, do pavio à caixa.', '["Selecionamos a cera de soja, preparamos o pavio e vertemos em temperatura controlada.","Cada lote cura com calma antes de ir para a caixa, o papel de seda e o laço dourado."]'),
  ('sustentabilidade', 'Sustentabilidade', 'Cera vegetal, queima limpa e embalagens pensadas para durar.', '["Usamos cera vegetal de queima limpa, pavio sem metais e vidros reutilizáveis.","As caixas são feitas para guardar, presentear e permanecer — o contrário do descarte imediato."]'),
  ('privacidade', 'Política de privacidade', 'Como a JS Aromas trata dados pessoais, em conformidade com a LGPD.', '["Controladora: JS Aromas. Contato: contato@jsaromas.com.br.","Coletamos nome, e-mail, CPF, telefone e endereço para criar sua conta, entregar pedidos, emitir nota e cumprir obrigações legais.","Não vendemos os seus dados. Fornecedores de pagamento (Mercado Pago), hospedagem e e-mail tratam dados só para executar o serviço.","Usamos cookies essenciais da sessão (conta e sacola).","Você pode pedir acesso, correção ou exclusão pelo e-mail de contato."]'),
  ('termos', 'Termos de uso', 'Condições de compra na loja JS Aromas.', '["Ao criar uma conta ou fazer um pedido, você concorda com estes termos.","Os preços valem no momento da confirmação do pedido. O pagamento é processado pelo Mercado Pago (Pix ou cartão).","A entrega começa depois da confirmação do pagamento."]'),
  ('trocas', 'Trocas e devoluções', 'Direito de arrependimento em 7 dias, nos termos do CDC.', '["Você pode desistir da compra em até 7 dias corridos após o recebimento, pelo Código de Defesa do Consumidor.","O produto deve estar sem uso, com a embalagem original. Velas acesas não são aceitas por higiene, salvo defeito.","Para abrir um chamado, escreva para contato@jsaromas.com.br."]'),
  ('prazos', 'Prazos de entrega', 'Frete por UF, grátis acima de R$ 299, pós-pagamento.', '["O prazo começa a contar após a confirmação do pagamento e a separação do pedido.","Sul e Sudeste: em geral 3 a 10 dias úteis. Demais regiões: 6 a 18 dias úteis.","Frete grátis para pedidos a partir de R$ 299."]'),
  ('cuidados', 'Cuidados com a vela', 'Como acender e cuidar da sua vela JS Aromas.', '["Na primeira queima, deixe a superfície derreter até as bordas (cerca de 2 horas).","Apara o pavio a 5 mm antes de cada uso. Não deixe a vela sozinha nem ao alcance de crianças.","Apague com um apagador ou tampando o vidro — evite soprar para reduzir fuligem."]'),
  ('contato', 'Contato', 'Fale com a JS Aromas.', '["E-mail: contato@jsaromas.com.br","WhatsApp: (11) 99999-9999","Instagram: @_js_aromas_","CNPJ: Informado na nota fiscal"]'),
  ('benefits', 'Benefícios', '', '[{"title":"Feito à mão","text":"Cada vela é vertida artesanalmente em pequenos lotes.","icon":"Hand"},{"title":"Cera vegetal","text":"Cera de soja 100% natural, queima limpa e sem fuligem.","icon":"Leaf"},{"title":"Pavio de algodão","text":"Chama estável, livre de chumbo e metais.","icon":"Flame"},{"title":"Longa duração","text":"Até 40 horas de queima perfumando seu lar.","icon":"Hourglass"}]'),
  ('kits', 'Kits presente', 'Presentes que ficam na memória', '["Caixas rígidas com acabamento dourado, cartão escrito à mão e embalagem perfumada."]')
on conflict (id) do nothing;

insert into public.testimonials (name, city, text, sort_order) values
  ('Mariana L.', 'São Paulo', 'O aroma de Âmbar & Baunilha transformou minha sala. A embalagem é um presente por si só.', 1),
  ('Carolina R.', 'Belo Horizonte', 'Comprei o kit para minha mãe e ela amou. Perfume delicado que dura muito.', 2),
  ('Juliana M.', 'Curitiba', 'Sândalo Noir é sofisticado demais. Já é minha terceira compra!', 3),
  ('Beatriz S.', 'Rio de Janeiro', 'Queima perfeita, sem fumaça, e o cheiro preenche o ambiente inteiro.', 4);

insert into public.coupons (code, kind, value, min_subtotal, active)
values ('BEMVINDA', 'percentual', 10, 0, true)
on conflict (code) do nothing;

create or replace function private.shipping_cost(p_state text, p_subtotal integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when p_subtotal >= coalesce((
      select (value #>> '{}')::integer from public.site_settings where key = 'free_shipping_from'
    ), 299) then 0
    else coalesce((
      select cost from public.shipping_rates where state = upper(trim(p_state))
    ), 39)
  end;
$$;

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

    insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
    select i.product_id, i.qty, 'cancelamento', 'order', new.id::text, i.unit_cost, 'Pedido cancelado'
    from public.order_items as i
    where i.order_id = new.id;
  end if;
  return new;
end;
$$;

create or replace function private.quote_coupon(p_code text, p_subtotal integer, p_lock boolean)
returns table (code text, kind text, discount integer, free_ship boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_coupon public.coupons%rowtype;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_discount integer := 0;
  v_free boolean := false;
begin
  if v_code = '' then
    return;
  end if;

  if p_lock then
    select * into v_coupon from public.coupons where coupons.code = v_code for update;
  else
    select * into v_coupon from public.coupons where coupons.code = v_code;
  end if;

  if not found or not v_coupon.active then
    raise exception 'cupom inválido';
  end if;
  if v_coupon.starts_at is not null and v_coupon.starts_at > now() then
    raise exception 'cupom inválido';
  end if;
  if v_coupon.ends_at is not null and v_coupon.ends_at < now() then
    raise exception 'cupom expirado';
  end if;
  if v_coupon.max_uses is not null and v_coupon.uses >= v_coupon.max_uses then
    raise exception 'cupom esgotado';
  end if;
  if p_subtotal < v_coupon.min_subtotal then
    raise exception 'pedido mínimo do cupom não atingido';
  end if;

  if v_coupon.kind = 'percentual' then
    v_discount := floor(p_subtotal * v_coupon.value / 100.0);
  elsif v_coupon.kind = 'valor_fixo' then
    v_discount := least(v_coupon.value, p_subtotal);
  elsif v_coupon.kind = 'frete_gratis' then
    v_free := true;
  end if;

  if p_lock then
    update public.coupons set uses = uses + 1 where id = v_coupon.id;
  end if;

  return query select v_coupon.code, v_coupon.kind, v_discount, v_free;
end;
$$;

create or replace function public.preview_coupon(p_code text, p_subtotal integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
begin
  select * into v_row from private.quote_coupon(p_code, p_subtotal, false);
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'code', v_row.code,
    'kind', v_row.kind,
    'discount', v_row.discount,
    'freeShip', v_row.free_ship
  );
end;
$$;

revoke all on function public.preview_coupon(text, integer) from public;
grant execute on function public.preview_coupon(text, integer) to anon, authenticated;

drop function if exists public.create_order(text, text, text, text, text, text, text, text, text, text, jsonb);
drop function if exists public.create_guest_order(text, text, text, text, text, text, text, text, text, text, text, jsonb);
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
  p_items jsonb,
  p_coupon text default null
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
  v_discount integer := 0;
  v_coupon_code text;
  v_free_ship boolean := false;
  v_quote record;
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

  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into v_quote from private.quote_coupon(p_coupon, v_subtotal, true);
    v_coupon_code := v_quote.code;
    v_discount := v_quote.discount;
    v_free_ship := v_quote.free_ship;
  end if;

  v_shipping := case when v_free_ship then 0 else private.shipping_cost(p_state, v_subtotal) end;

  insert into public.orders (
    user_id, status, subtotal, freight_free, shipping_cost, total, coupon_code, discount,
    customer_name, email, cpf, phone,
    address_line, address_number, complement, neighborhood, city, state, zip
  ) values (
    p_user,
    'aguardando_pagamento',
    v_subtotal,
    v_shipping = 0,
    v_shipping,
    v_subtotal - v_discount + v_shipping,
    v_coupon_code,
    v_discount,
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

  insert into public.order_items (order_id, product_id, name, unit_price, qty, unit_cost)
  select v_order, p.id, p.name, p.price, (item.value ->> 'qty')::integer, coalesce(p.production_cost, 0)
  from jsonb_array_elements(p_items) as item
  join public.products as p on p.id = item.value ->> 'product_id';

  insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
  select p.id, -((item.value ->> 'qty')::integer), 'venda', 'order', v_order::text, coalesce(p.production_cost, 0), 'Pedido'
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

revoke all on function private.place_order(uuid, text, text, text, text, text, text, text, text, text, text, text, jsonb, text) from public, anon, authenticated;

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
  p_items jsonb,
  p_coupon text default null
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
    p_city, p_state, p_zip, p_items, p_coupon
  );
end;
$$;

revoke all on function public.create_order(text, text, text, text, text, text, text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.create_order(text, text, text, text, text, text, text, text, text, text, jsonb, text) to authenticated;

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
  p_items jsonb,
  p_coupon text default null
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
    p_city, p_state, p_zip, p_items, p_coupon
  );
end;
$$;

revoke all on function public.create_guest_order(text, text, text, text, text, text, text, text, text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.create_guest_order(text, text, text, text, text, text, text, text, text, text, text, jsonb, text) to service_role;

create or replace function private.produce_batch(p_product_id text, p_qty integer)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost numeric(12,2) := 0;
  v_line numeric(12,4);
  v_recipe record;
  v_needed numeric(12,3);
  v_batch uuid := gen_random_uuid();
begin
  if not private.is_admin() then
    raise exception 'not authorized';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception 'quantidade inválida';
  end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'produto não encontrado';
  end if;
  if not exists (select 1 from public.product_recipes where product_id = p_product_id) then
    raise exception 'ficha técnica vazia';
  end if;

  for v_recipe in
    select r.quantity_used, s.id as supply_id, s.name, s.unit_type, s.unit_cost, s.stock_quantity
    from public.product_recipes as r
    join public.supplies as s on s.id = r.supply_id
    where r.product_id = p_product_id
    for update of s
  loop
    v_needed := v_recipe.quantity_used * p_qty;
    if v_recipe.unit_type = 'KG' then
      v_needed := v_needed;
    end if;
    if v_recipe.stock_quantity < v_needed then
      raise exception 'insumo insuficiente: %', v_recipe.name;
    end if;
    v_line := coalesce(v_recipe.unit_cost, 0) * v_recipe.quantity_used;
    v_cost := v_cost + v_line;

    update public.supplies
    set stock_quantity = stock_quantity - v_needed
    where id = v_recipe.supply_id;

    insert into public.stock_moves (supply_id, qty, kind, ref_type, ref_id, unit_cost, note)
    values (v_recipe.supply_id, -v_needed, 'producao', 'batch', v_batch::text, coalesce(v_recipe.unit_cost, 0), p_product_id);
  end loop;

  update public.products
  set stock = stock + p_qty, production_cost = round(v_cost, 2)
  where id = p_product_id;

  insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
  values (p_product_id, p_qty, 'producao', 'batch', v_batch::text, v_cost, 'Lote produzido');

  return round(v_cost, 2);
end;
$$;

revoke all on function private.produce_batch(text, integer) from public, anon;
grant execute on function private.produce_batch(text, integer) to authenticated;

create or replace function public.produce_batch(p_product_id text, p_qty integer)
returns numeric
language sql
security definer
set search_path = ''
as $$
  select private.produce_batch(p_product_id, p_qty);
$$;

revoke all on function public.produce_batch(text, integer) from public, anon;
grant execute on function public.produce_batch(text, integer) to authenticated;

create or replace function private.record_purchase(
  p_supply_id uuid,
  p_packages numeric,
  p_total_cost numeric,
  p_supplier text,
  p_note text,
  p_purchased_at date
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_qty numeric(12,3);
  v_pkg numeric(12,3);
begin
  if not private.is_admin() then
    raise exception 'not authorized';
  end if;
  select package_quantity into v_pkg from public.supplies where id = p_supply_id for update;
  if not found then
    raise exception 'insumo não encontrado';
  end if;
  v_qty := p_packages * v_pkg;

  insert into public.purchases (supply_id, packages, total_cost, supplier, note, purchased_at)
  values (p_supply_id, p_packages, p_total_cost, nullif(trim(coalesce(p_supplier, '')), ''), nullif(trim(coalesce(p_note, '')), ''), coalesce(p_purchased_at, current_date))
  returning id into v_id;

  update public.supplies
  set
    purchase_price = case when p_packages > 0 then round(p_total_cost / p_packages, 2) else purchase_price end,
    stock_quantity = stock_quantity + v_qty
  where id = p_supply_id;

  insert into public.stock_moves (supply_id, qty, kind, ref_type, ref_id, unit_cost, note)
  values (p_supply_id, v_qty, 'compra', 'purchase', v_id::text, case when v_qty > 0 then p_total_cost / v_qty else 0 end, p_supplier);

  return v_id;
end;
$$;

create or replace function public.record_purchase(
  p_supply_id uuid,
  p_packages numeric,
  p_total_cost numeric,
  p_supplier text default null,
  p_note text default null,
  p_purchased_at date default current_date
) returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.record_purchase(p_supply_id, p_packages, p_total_cost, p_supplier, p_note, p_purchased_at);
$$;

revoke all on function public.record_purchase(uuid, numeric, numeric, text, text, date) from public, anon;
grant execute on function public.record_purchase(uuid, numeric, numeric, text, text, date) to authenticated;
