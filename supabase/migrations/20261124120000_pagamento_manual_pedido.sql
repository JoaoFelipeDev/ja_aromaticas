-- Venda externa (orçamento virando pedido) paga em dinheiro, Pix direto ou
-- transferência não é Mercado Pago: usa a conta que o painel escolhe ao marcar
-- o pedido como pago, em vez de sempre cair em "Mercado Pago".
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
    v_account := coalesce(
      v_existing.account_id,
      case new.payment_method
        when 'dinheiro' then private.financial_account_id('caixa')
        when 'pix_manual' then private.financial_account_id('caixa')
        when 'transferencia' then private.financial_account_id('banco')
        else private.financial_account_id('mercado_pago')
      end
    );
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

drop trigger if exists financial_sync_orders on public.orders;
create trigger financial_sync_orders
  after insert or delete or update of status, total, customer_name, payment_method
  on public.orders
  for each row execute function private.sync_order_financial_entry();
