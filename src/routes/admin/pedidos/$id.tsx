import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell, Field, StatusBadge, fieldClass } from "@/components/admin/ui";
import { loadAdminOrder, updateOrderStatus } from "@/lib/admin/api";
import { formatBRL } from "@/data/mock";
import { orderStatusLabel } from "@/lib/site";

export const Route = createFileRoute("/admin/pedidos/$id")({
  loader: ({ params }) => loadAdminOrder({ data: params.id }),
  head: () => ({ meta: [{ title: "Pedido — Admin JS Aromas" }] }),
  component: PedidoAdmin,
});

const flow = ["pago", "em_separacao", "enviado", "entregue"] as const;

function PedidoAdmin() {
  const order = Route.useLoaderData();
  const [tracking, setTracking] = useState(order?.tracking_code ?? "");
  const [message, setMessage] = useState<string | null>(null);
  if (!order) return <AdminShell title="Pedido"><p>Pedido não encontrado.</p></AdminShell>;

  const next = flow[flow.indexOf(order.status as typeof flow[number]) + 1];

  const act = (status: string) => {
    void updateOrderStatus({ data: { id: order.id, status, ...(status === "enviado" ? { tracking_code: tracking } : {}) } })
      .then(() => location.reload())
      .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Não atualizou."));
  };

  return (
    <AdminShell title={`Pedido ${order.id.slice(0, 8)}`}>
      <p className="mb-4"><Link to="/admin/pedidos" className="text-sm text-gold-deep">← Pedidos</Link></p>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-2 text-sm">
          <StatusBadge status={order.status} />
          <p className="font-serif text-3xl">{order.customer_name}</p>
          <p>{order.email}</p>
          <p>CPF {order.cpf} · {order.phone}</p>
          <p>{order.address_line}, {order.address_number} {order.complement} — {order.neighborhood}</p>
          <p>{order.city}/{order.state} · {order.zip}</p>
          <p>Pagamento: {order.payment_method ?? "—"}</p>
          {order.coupon_code && <p>Cupom {order.coupon_code} (−{formatBRL(order.discount)})</p>}
        </section>
        <section>
          <ul className="space-y-2 text-sm">
            {order.order_items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span>{item.qty}× {item.name}</span>
                <span>{formatBRL(item.unit_price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 text-sm">
            <p>Subtotal {formatBRL(order.subtotal)}</p>
            <p>Frete {order.shipping_carrier ? `${order.shipping_carrier} · ` : ""}{formatBRL(order.shipping_cost)}</p>
            <p className="font-serif text-2xl">Total {formatBRL(order.total)}</p>
          </div>
        </section>
      </div>
      {order.status !== "cancelado" && order.status !== "entregue" && (
        <div className="mt-8 flex flex-wrap items-end gap-3">
          {order.status === "pago" || next === "enviado" || order.status === "em_separacao" ? (
            <Field label="Rastreio">
              <input className={fieldClass} value={tracking} onChange={(event) => setTracking(event.target.value)} />
            </Field>
          ) : null}
          {next && (
            <button type="button" className="btn-gold px-5 py-2" onClick={() => act(next)}>
              Marcar {orderStatusLabel[next] ?? next}
            </button>
          )}
          <button type="button" className="text-sm text-rose-700" onClick={() => act("cancelado")}>Cancelar pedido</button>
        </div>
      )}
      {message && <p className="mt-4 text-sm text-destructive">{message}</p>}
    </AdminShell>
  );
}
