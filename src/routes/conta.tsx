import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";
import { fetchAccount } from "@/lib/catalog";
import { formatBRL } from "@/data/mock";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { orderStatusLabel } from "@/lib/site";

export const Route = createFileRoute("/conta")({
  loader: async () => {
    const account = await fetchAccount();
    if (!account.email) throw redirect({ to: "/entrar", search: { redirect: "/conta" } });
    return account;
  },
  head: () => ({ meta: [{ title: "Minha conta — JS Aromas" }] }),
  component: Conta,
});

function statusLabel(status: string) {
  return orderStatusLabel[status] ?? status;
}

function Conta() {
  const account = Route.useLoaderData();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(account.profile?.full_name ?? "");
  const [phone, setPhone] = useState(account.profile?.phone ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <ShopFrame title="Minha conta">
      <p className="text-sm text-muted-foreground">{account.email}</p>
      <form
        className="mt-8 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setSaved(false);
          void getBrowserSupabase().auth.getUser().then(async ({ data }) => {
            if (!data.user) return;
            const { error } = await getBrowserSupabase().from("profiles").update({ full_name: name.trim(), phone: phone.trim() }).eq("id", data.user.id);
            setPending(false);
            if (!error) setSaved(true);
          });
        }}
      >
        <Field label="Nome">
          <input className={fieldClass} required value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Telefone">
          <input className={fieldClass} required minLength={8} value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>
        {saved && <p className="text-sm text-muted-foreground">Dados atualizados.</p>}
        <button className="btn-outline-gold px-8 py-3 disabled:opacity-50" disabled={pending}>Salvar dados</button>
      </form>

      <h2 className="mt-14 text-3xl">Pedidos</h2>
      <div className="mt-6 space-y-4">
        {account.orders.length === 0 && <p className="text-sm text-muted-foreground">Você ainda não fez um pedido.</p>}
        {account.orders.map((order) => (
          <Link key={order.id} to="/pedido/$id" params={{ id: order.id }} search={{ token: "" }} className="block border border-gold/40 p-5 transition hover:border-gold">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-serif text-2xl">{formatBRL(order.total || order.subtotal)}</p>
              <p className="text-xs uppercase tracking-[0.18em] text-gold-deep">{statusLabel(order.status)}</p>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {new Date(order.created_at).toLocaleDateString("pt-BR")} · {order.freight_free || order.shipping_cost === 0 ? "Frete grátis" : `Frete ${formatBRL(order.shipping_cost)}`}
            </p>
          </Link>
        ))}
      </div>
      <button
        className="mt-10 text-[0.68rem] uppercase tracking-[0.2em] text-muted-foreground"
        onClick={() => {
          void signOut().then(() => navigate({ to: "/" }));
        }}
      >
        Sair
      </button>
    </ShopFrame>
  );
}
