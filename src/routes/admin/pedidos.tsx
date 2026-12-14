import { Outlet, createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, StatusBadge, fieldClass } from "@/components/admin/ui";
import { loadAdminOrders } from "@/lib/admin/api";
import { formatBRL } from "@/data/mock";
import { orderStatusLabel } from "@/lib/site";

export const Route = createFileRoute("/admin/pedidos")({
  loader: () => loadAdminOrders(),
  head: () => ({ meta: [{ title: "Pedidos — Admin JS Aromas" }] }),
  component: Pedidos,
});

function Pedidos() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname !== "/admin/pedidos") return <Outlet />;
  return <PedidosLista />;
}

function PedidosLista() {
  const orders = Route.useLoaderData();
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      orders.filter((order) => {
        if (status && order.status !== status) return false;
        const hay = `${order.customer_name} ${order.email ?? ""} ${order.id}`.toLowerCase();
        return hay.includes(query.toLowerCase());
      }),
    [orders, status, query],
  );

  return (
    <AdminShell
      title="Pedidos"
      actions={
        <Link to="/admin/pedidos/novo" className="btn-gold px-4 py-2">
          + Novo pedido
        </Link>
      }
    >
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Pedidos da loja e vendas já pagas no WhatsApp. Use + Novo pedido para lançar Pix direto ou
        dinheiro e cair no Financeiro.
      </p>
      <div className="mb-6 flex flex-wrap gap-3">
        <input
          className={`${fieldClass} max-w-xs`}
          placeholder="Nome, e-mail ou id"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          className={fieldClass}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Todos os status</option>
          {Object.entries(orderStatusLabel).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Cliente</th>
            <th>Status</th>
            <th>Total</th>
            <th>Data</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {filtered.map((order) => (
            <tr key={order.id} className="border-t border-gold/15">
              <td className="py-3">
                <p>{order.customer_name}</p>
                <p className="text-xs text-muted-foreground">{order.email}</p>
              </td>
              <td>
                <StatusBadge status={order.status} />
              </td>
              <td>{formatBRL(order.total)}</td>
              <td>{new Date(order.created_at).toLocaleDateString("pt-BR")}</td>
              <td className="text-right">
                <Link to="/admin/pedidos/$id" params={{ id: order.id }} className="text-gold-deep">
                  Abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
