import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, Field, Money, MoneyInput, fieldClass } from "@/components/admin/ui";
import { createAdminOrder, loadAdminProducts, type AdminOrderItemInput } from "@/lib/admin/api";
import {
  MANUAL_PAYMENT_METHODS,
  type ManualPaymentMethod,
} from "@/lib/admin/manual-payment";
import { formatBRL } from "@/data/mock";
import { formatPhone, isValidEmail } from "@/lib/brazil";

export const Route = createFileRoute("/admin/pedidos/novo")({
  loader: () => loadAdminProducts(),
  head: () => ({ meta: [{ title: "Novo pedido — Admin JS Aromas" }] }),
  component: NovoPedido,
});

type Line = AdminOrderItemInput;

function NovoPedido() {
  const products = Route.useLoaderData();
  const navigate = useNavigate();
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>("pix_manual");
  const [shipping, setShipping] = useState(0);
  const [pick, setPick] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const subtotal = useMemo(
    () =>
      lines.reduce((sum, line) => sum + Math.max(0, line.unit_price) * Math.max(0, line.qty), 0),
    [lines],
  );
  const total = subtotal + Math.max(0, shipping);

  const addProduct = (id: string) => {
    const product = products.find((row) => row.id === id);
    if (!product) return;
    setLines((current) => {
      const existing = current.find((line) => line.product_id === id);
      if (existing) {
        return current.map((line) =>
          line.product_id === id ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [
        ...current,
        {
          product_id: product.id,
          name: product.name,
          unit_price: product.price,
          qty: 1,
        },
      ];
    });
    setPick("");
  };

  return (
    <AdminShell title="Novo pedido">
      <p className="mb-2">
        <Link to="/admin/pedidos" className="text-sm text-gold-deep">
          ← Pedidos
        </Link>
      </p>
      <p className="mb-8 max-w-2xl text-sm text-muted-foreground">
        Venda já paga no WhatsApp, Pix direto ou dinheiro. O pedido entra como pago e cai no
        Financeiro (Caixa ou Banco). Não usa Mercado Pago.
      </p>
      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (email.trim() && !isValidEmail(email.trim())) {
            setMessage("E-mail inválido.");
            return;
          }
          if (!lines.length) {
            setMessage("Inclua ao menos um item.");
            return;
          }
          setPending(true);
          setMessage(null);
          void createAdminOrder({
            data: {
              customer_name: customerName,
              phone,
              email,
              payment_method: paymentMethod,
              shipping_cost: shipping,
              items: lines,
            },
          })
            .then((id) => navigate({ to: "/admin/pedidos/$id", params: { id } }))
            .catch((err: unknown) => {
              setPending(false);
              setMessage(err instanceof Error ? err.message : "Não criou o pedido.");
            });
        }}
      >
        <section className="grid gap-4 rounded-lg border border-gold/20 p-5 md:grid-cols-2">
          <Field label="Nome da cliente">
            <input
              className={fieldClass}
              required
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </Field>
          <Field label="WhatsApp">
            <input
              className={fieldClass}
              value={phone}
              onChange={(event) => setPhone(formatPhone(event.target.value))}
              placeholder="(54) 99999-9999"
            />
          </Field>
          <Field label="E-mail (opcional)">
            <input
              className={fieldClass}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field label="Como pagou">
            <select
              className={fieldClass}
              value={paymentMethod}
              onChange={(event) =>
                setPaymentMethod(event.target.value as ManualPaymentMethod)
              }
            >
              {MANUAL_PAYMENT_METHODS.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Frete (se cobrou)">
            <MoneyInput value={shipping} onChange={(next) => setShipping(next ?? 0)} />
          </Field>
        </section>

        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <h2 className="font-serif text-2xl">Itens</h2>
          <Field label="Adicionar do catálogo">
            <select
              className={fieldClass}
              value={pick}
              onChange={(event) => {
                if (event.target.value) addProduct(event.target.value);
              }}
            >
              <option value="">Escolher produto</option>
              {products
                .filter((row) => row.active)
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name} · {formatBRL(row.price)}
                  </option>
                ))}
            </select>
          </Field>
          <div className="space-y-3">
            {lines.map((line, index) => (
              <div
                key={`${line.product_id ?? line.name}-${index}`}
                className="grid gap-2 md:grid-cols-[1fr_7rem_7rem_auto]"
              >
                <input
                  className={fieldClass}
                  value={line.name}
                  onChange={(event) => {
                    const next = [...lines];
                    next[index] = { ...line, name: event.target.value };
                    setLines(next);
                  }}
                />
                <input
                  className={fieldClass}
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(event) => {
                    const next = [...lines];
                    next[index] = { ...line, qty: Number(event.target.value) };
                    setLines(next);
                  }}
                />
                <MoneyInput
                  value={line.unit_price}
                  onChange={(next) => {
                    const copy = [...lines];
                    copy[index] = { ...line, unit_price: next ?? 0 };
                    setLines(copy);
                  }}
                />
                <button
                  type="button"
                  className="text-sm text-rose-700"
                  onClick={() => setLines(lines.filter((_, row) => row !== index))}
                >
                  Apagar
                </button>
              </div>
            ))}
            {!lines.length && <p className="text-sm text-muted-foreground">Nenhum item ainda.</p>}
          </div>
          <p className="text-sm">
            Subtotal <Money value={subtotal} /> · Total <Money value={total} />
          </p>
        </section>

        <div className="flex flex-wrap gap-3">
          <button className="btn-gold px-6 py-3" disabled={pending}>
            {pending ? "Salvando…" : "Salvar pedido pago"}
          </button>
          <Link to="/admin/pedidos" className="btn-outline-gold px-6 py-3">
            Cancelar
          </Link>
        </div>
        {message && <p className="text-sm text-destructive">{message}</p>}
      </form>
    </AdminShell>
  );
}
