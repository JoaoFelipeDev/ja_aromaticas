create or replace function private.delete_purchase(p_purchase_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase public.purchases%rowtype;
  v_pkg numeric(12,3);
  v_qty numeric(12,3);
  v_stock numeric(12,3);
  v_price numeric(12,2);
begin
  if not private.is_admin() then
    raise exception 'not authorized';
  end if;

  select * into v_purchase from public.purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'compra não encontrada';
  end if;

  select package_quantity, stock_quantity into v_pkg, v_stock
  from public.supplies
  where id = v_purchase.supply_id
  for update;
  if not found then
    raise exception 'insumo não encontrado';
  end if;

  v_qty := v_purchase.packages * v_pkg;
  if v_stock < v_qty then
    raise exception 'insumo já usado';
  end if;

  update public.supplies
  set stock_quantity = stock_quantity - v_qty
  where id = v_purchase.supply_id;

  delete from public.stock_moves
  where ref_type = 'purchase' and ref_id = v_purchase.id::text;

  delete from public.purchases where id = v_purchase.id;

  select round(total_cost / nullif(packages, 0), 2) into v_price
  from public.purchases
  where supply_id = v_purchase.supply_id and packages > 0
  order by purchased_at desc, created_at desc
  limit 1;

  if v_price is not null then
    update public.supplies set purchase_price = v_price where id = v_purchase.supply_id;
  end if;

  return true;
end;
$$;

create or replace function public.delete_purchase(p_purchase_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.delete_purchase(p_purchase_id);
$$;

revoke all on function public.delete_purchase(uuid) from public, anon;
grant execute on function public.delete_purchase(uuid) to authenticated;
