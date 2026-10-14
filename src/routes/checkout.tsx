import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";
import { useCart } from "@/components/shop/cart";
import { formatBRL } from "@/data/mock";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout — JS Aromas" }] }),
  component: Checkout,
});

function Checkout() {
  const { user, loading } = useAuth();
  const { items, clear } = useCart();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/entrar", search: { redirect: "/checkout" } });
  }, [loading, user, navigate]);

  const total = items.reduce((sum, item) => sum + item.qty * item.product.price, 0);

  return (
    <ShopFrame title="Finalizar compra">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sua sacola está vazia.</p>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setPending(true);
            setError(null);
            void getBrowserSupabase()
              .rpc("create_order", {
                p_customer_name: name,
                p_phone: phone,
                p_address_line: address,
                p_city: city,
                p_state: state,
                p_zip: zip,
                p_items: items.map((item) => ({ product_id: item.product.id, qty: item.qty })),
              })
              .then(({ data, error: rpcError }) => {
                setPending(false);
                if (rpcError || typeof data !== "string") {
                  const message = rpcError?.message ?? "";
                  setError(message.includes("dados") || message.includes("produto") || message.includes("sacola") ? message : "Não foi possível registrar o pedido.");
                  return;
                }
                clear();
                void navigate({ to: "/pedido/$id", params: { id: data } });
              });
          }}
        >
          <ul className="space-y-3 text-sm">
            {items.map((item) => (
              <li key={item.product.id} className="flex justify-between gap-4">
                <span>{item.qty}× {item.product.name}</span>
                <span className="text-gold-deep">{formatBRL(item.product.price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between font-serif text-2xl">
            <span>Subtotal</span>
            <span>{formatBRL(total)}</span>
          </div>
          <p className="text-xs text-muted-foreground">{total >= 299 ? "Frete grátis neste pedido." : "O frete será calculado depois. O pagamento ainda não é cobrado aqui."}</p>
          <Field label="Nome">
            <input className={fieldClass} required value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Telefone">
            <input className={fieldClass} required minLength={8} value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label="Endereço">
            <input className={fieldClass} required value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-[1fr_6rem_8rem]">
            <Field label="Cidade">
              <input className={fieldClass} required value={city} onChange={(event) => setCity(event.target.value)} />
            </Field>
            <Field label="UF">
              <input className={fieldClass} required minLength={2} maxLength={2} value={state} onChange={(event) => setState(event.target.value.toUpperCase())} />
            </Field>
            <Field label="CEP">
              <input className={fieldClass} required minLength={8} value={zip} onChange={(event) => setZip(event.target.value)} />
            </Field>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending || !user}>
            {pending ? "Registrando…" : "Confirmar pedido"}
          </button>
        </form>
      )}
    </ShopFrame>
  );
}
