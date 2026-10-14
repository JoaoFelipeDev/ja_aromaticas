import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ShopFrame } from "@/components/shop/frame";
import { fetchOrder } from "@/lib/catalog";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/pedido/$id")({
  loader: async ({ params }) => {
    const result = await fetchOrder({ data: params.id });
    if (!result.signedIn) throw redirect({ to: "/entrar", search: { redirect: `/pedido/${params.id}` } });
    return { order: result.order };
  },
  head: () => ({ meta: [{ title: "Pedido — JS Aromas" }] }),
  component: Pedido,
});

function Pedido() {
  const { order } = Route.useLoaderData();
  if (!order) {
    return (
      <ShopFrame title="Pedido">
        <p className="text-sm text-muted-foreground">Não encontramos esse pedido na sua conta.</p>
        <Link to="/conta" className="btn-outline-gold mt-8 inline-block px-8 py-3">Ver meus pedidos</Link>
      </ShopFrame>
    );
  }
  return (
    <ShopFrame title="Pedido recebido">
      <p className="text-sm text-muted-foreground">
        Guardamos o seu pedido. O pagamento ainda não é cobrado nesta etapa — o status fica em aguardando pagamento.
      </p>
      <ul className="mt-8 space-y-3 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4">
            <span>{item.qty}× {item.name}</span>
            <span className="text-gold-deep">{formatBRL(item.unit_price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-between font-serif text-3xl">
        <span>Subtotal</span>
        <span>{formatBRL(order.subtotal)}</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {order.customer_name} · {order.address_line}, {order.city}/{order.state} · {order.zip}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{order.freight_free ? "Frete grátis" : "Frete a calcular"}</p>
      <Link to="/conta" className="btn-outline-gold mt-8 inline-block px-8 py-3">Ver meus pedidos</Link>
    </ShopFrame>
  );
}
