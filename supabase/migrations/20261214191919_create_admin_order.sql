-- Pedido avulso no painel (venda WhatsApp já paga). Checkout público continua
-- exigindo e-mail e CPF em private.place_order.
alter table public.orders drop constraint if exists orders_guest_contact_check;

create or replace function public.create_admin_order(
  p_customer_name text,
  p_phone text,
  p_email text,
  p_payment_method text,
  p_shipping_cost integer,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_price integer;
  v_name text;
  v_product_id text;
  v_subtotal integer := 0;
  v_shipping integer := greatest(coalesce(p_shipping_cost, 0), 0);
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_take integer;
begin
  if not private.is_admin() then
    raise exception 'not authorized';
  end if;

  if p_customer_name is null or length(trim(p_customer_name)) = 0 then
    raise exception 'informe o nome da cliente';
  end if;

  if p_payment_method not in ('dinheiro', 'pix_manual', 'transferencia') then
    raise exception 'escolha como a cliente pagou';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'inclua ao menos um item';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 0);
    v_price := greatest(coalesce(round((v_item ->> 'unit_price')::numeric), 0), 0)::integer;
    v_name := trim(coalesce(v_item ->> 'name', ''));
    if v_qty < 1 or length(v_name) = 0 then
      raise exception 'item inválido';
    end if;
    v_subtotal := v_subtotal + v_price * v_qty;
  end loop;

  insert into public.orders (
    user_id, status, subtotal, freight_free, shipping_cost, total, discount,
    customer_name, email, cpf, phone,
    address_line, address_number, complement, neighborhood, city, state, zip,
    payment_method
  ) values (
    null,
    'pago',
    v_subtotal,
    v_shipping = 0,
    v_shipping,
    v_subtotal + v_shipping,
    0,
    trim(p_customer_name),
    v_email,
    null,
    v_phone,
    'Venda WhatsApp',
    null,
    null,
    null,
    'São Marcos',
    'RS',
    '95190000',
    p_payment_method
  )
  returning id into v_order;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 0);
    v_price := greatest(coalesce(round((v_item ->> 'unit_price')::numeric), 0), 0)::integer;
    v_name := trim(coalesce(v_item ->> 'name', ''));
    v_product_id := nullif(trim(coalesce(v_item ->> 'product_id', '')), '');

    if v_product_id is not null then
      select * into v_product from public.products where id = v_product_id for update;
      if not found then
        raise exception 'produto indisponível: %', v_name;
      end if;
      insert into public.order_items (order_id, product_id, name, unit_price, qty, unit_cost)
      values (v_order, v_product.id, v_name, v_price, v_qty, coalesce(v_product.production_cost, 0));
      v_take := least(v_product.stock, v_qty);
      if v_take > 0 then
        update public.products set stock = stock - v_take where id = v_product.id;
        insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
        values (
          v_product.id,
          -v_take,
          'venda',
          'order',
          v_order::text,
          coalesce(v_product.production_cost, 0),
          'Venda WhatsApp'
        );
      end if;
    else
      insert into public.order_items (order_id, product_id, name, unit_price, qty, unit_cost)
      values (v_order, null, v_name, v_price, v_qty, 0);
    end if;
  end loop;

  return v_order;
end;
$$;

revoke all on function public.create_admin_order(text, text, text, text, integer, jsonb) from public, anon;
grant execute on function public.create_admin_order(text, text, text, text, integer, jsonb) to authenticated;

-- Pedidos de teste do Playwright (HML), ainda aguardando pagamento.
update public.orders
set status = 'cancelado'
where status is distinct from 'cancelado'
  and (
    customer_name = 'Comprador Playwright'
    or email ilike 'playwright.e2e.%@example.com'
  );

delete from public.orders
where customer_name = 'Comprador Playwright'
   or email ilike 'playwright.e2e.%@example.com';
