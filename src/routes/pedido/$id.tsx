import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShopFrame } from "@/components/shop/frame";
import { fetchOrder, type OrderRow } from "@/lib/catalog";
import { formatBRL } from "@/data/mock";
import { orderStatusLabel } from "@/lib/site";

export const Route = createFileRoute("/pedido/$id")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? search["token"] : "",
  }),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ params, deps }) => {
    const token = deps.token;
    const result = await fetchOrder({
      data: { id: params.id, ...(token ? { token } : {}) },
    });
    return { order: result.order, guest: result.guest };
  },
  head: () => ({ meta: [{ title: "Pedido — JS Aromas" }] }),
  component: Pedido,
});

function Pedido() {
  const initial = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const [order, setOrder] = useState<OrderRow | null>(initial.order);

  useEffect(() => {
    if (!order || order.status !== "aguardando_pagamento") return;
    const key = `mp-redirect-${order.id}`;
    if (order.payment_url && !sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      window.location.assign(order.payment_url);
      return;
    }
    const timer = window.setInterval(() => {
      const stored = search.token || sessionStorage.getItem(`js-aromas-order-${params.id}`) || "";
      void fetchOrder({
        data: { id: params.id, ...(stored ? { token: stored } : {}) },
      }).then((result) => {
        if (result.order) setOrder(result.order);
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [order, params.id, search.token]);

  if (!order) {
    return (
      <ShopFrame title="Pedido">
        <p className="text-sm text-muted-foreground">Não encontramos esse pedido. Se você comprou sem conta, use o link enviado por e-mail.</p>
        <Link to="/" className="btn-outline-gold mt-8 inline-block px-8 py-3">Voltar à loja</Link>
      </ShopFrame>
    );
  }

  const waiting = order.status === "aguardando_pagamento";
  const address = [order.address_line, order.address_number, order.complement, order.neighborhood].filter(Boolean).join(", ");
  return (
    <ShopFrame title={waiting ? "Aguardando pagamento" : "Pedido"}>
      <p className="text-sm uppercase tracking-[0.18em] text-gold-deep">{orderStatusLabel[order.status] ?? order.status}</p>
      {waiting && (
        <p className="mt-4 text-sm text-muted-foreground">
          O valor é cobrado pelo Mercado Pago. Você pode pagar com Pix ou cartão. Esta página atualiza sozinha quando o pagamento entrar.
        </p>
      )}
      {order.status === "pago" && <p className="mt-4 text-sm text-muted-foreground">Pagamento confirmado. Vamos separar o seu pedido.</p>}
      {order.status === "enviado" && (
        <p className="mt-4 text-sm text-muted-foreground">
          Pedido enviado{order.tracking_code ? ` · rastreio ${order.tracking_code}` : ""}.
        </p>
      )}
      {order.pix_copy && waiting && (
        <div className="mt-6 rounded-md border border-gold/40 p-4">
          {order.pix_qr && <img src={`data:image/png;base64,${order.pix_qr}`} alt="QR Code Pix" className="mx-auto h-48 w-48" />}
          <p className="mt-3 text-xs text-muted-foreground">Pix copia e cola</p>
          <p className="mt-1 break-all text-sm">{order.pix_copy}</p>
        </div>
      )}
      <ul className="mt-8 space-y-3 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4">
            <span>{item.qty}× {item.name}</span>
            <span className="text-gold-deep">{formatBRL(item.unit_price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-between text-sm">
        <span>Frete{order.shipping_carrier ? ` · ${order.shipping_carrier}` : ""}</span>
        <span>{order.freight_free || order.shipping_cost === 0 ? "Grátis" : formatBRL(order.shipping_cost)}</span>
      </div>
      <div className="mt-6 flex justify-between font-serif text-3xl">
        <span>Total</span>
        <span>{formatBRL(order.total || order.subtotal + order.shipping_cost)}</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {order.customer_name} · {address}, {order.city}/{order.state} · {order.zip}
      </p>
      {waiting && order.payment_url && (
        <a href={order.payment_url} className="btn-gold mt-8 inline-block px-8 py-4">Pagar com Pix ou cartão</a>
      )}
      {waiting && !order.payment_url && (
        <p className="mt-8 text-sm text-muted-foreground">O checkout de pagamento ainda não está configurado neste ambiente. O pedido já está registrado.</p>
      )}
      {initial.guest ? (
        <Link to="/" className="btn-outline-gold mt-6 inline-block px-8 py-3">Voltar à loja</Link>
      ) : (
        <Link to="/conta" className="btn-outline-gold mt-6 inline-block px-8 py-3">Ver meus pedidos</Link>
      )}
    </ShopFrame>
  );
}
