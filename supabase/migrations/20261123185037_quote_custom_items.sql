alter table public.order_items
  alter column product_id drop not null;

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
    where i.order_id = new.id and i.product_id is not null and p.id = i.product_id;

    insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
    select i.product_id, i.qty, 'cancelamento', 'order', new.id::text, i.unit_cost, 'Pedido cancelado'
    from public.order_items as i
    where i.order_id = new.id and i.product_id is not null;
  end if;
  return new;
end;
$$;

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
  v_take integer;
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
      continue;
    end if;
    if not exists (select 1 from public.products where id = v_item.product_id) then
      raise exception 'produto indisponível: %', v_item.name;
    end if;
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
    qi.product_id,
    qi.name,
    qi.unit_price,
    qi.qty,
    coalesce(p.production_cost, 0)
  from public.quote_items as qi
  left join public.products as p on p.id = qi.product_id
  where qi.quote_id = v_quote.id;

  for v_item in select * from public.quote_items where quote_id = v_quote.id order by sort_order
  loop
    if v_item.product_id is null then
      continue;
    end if;
    select * into v_product from public.products where id = v_item.product_id for update;
    v_take := least(v_product.stock, v_item.qty);
    if v_take > 0 then
      update public.products set stock = stock - v_take where id = v_product.id;
      insert into public.stock_moves (product_id, qty, kind, ref_type, ref_id, unit_cost, note)
      values (
        v_item.product_id,
        -v_take,
        'venda',
        'order',
        v_order::text,
        coalesce(v_product.production_cost, 0),
        case
          when v_take < v_item.qty then format('Orçamento — encomenda, produzir %s', v_item.qty - v_take)
          else 'Orçamento'
        end
      );
    end if;
  end loop;

  update public.quotes
  set status = 'convertido', order_id = v_order, updated_at = now()
  where id = v_quote.id;

  return v_order;
end;
$$;
