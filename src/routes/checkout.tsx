import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";
import { useCart } from "@/components/shop/cart";
import { formatBRL } from "@/data/mock";
import { digitsOnly, formatCep, formatCpf, formatPhone, isValidCpf, isValidEmail } from "@/lib/brazil";
import { fetchCep } from "@/lib/cep";
import { previewCoupon } from "@/lib/coupon-server";
import { checkoutTotal, type CouponQuote } from "@/lib/coupon";
import { placeOrder } from "@/lib/orders";
import { BRAZIL_STATES, ORIGIN, type CarrierQuote, type ShippingOptionId } from "@/lib/shipping";
import { quoteShipping } from "@/lib/shipping-server";
import { useSite } from "@/components/shop/site";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Compra rápida — JS Aromas" }] }),
  component: Checkout,
});

function Checkout() {
  const { user, loading } = useAuth();
  const { items, ready, clear } = useCart();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [zip, setZip] = useState("");
  const [address, setAddress] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [cepStatus, setCepStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<CouponQuote | null>(null);
  const [carrier, setCarrier] = useState<ShippingOptionId>("");
  const [quotes, setQuotes] = useState<CarrierQuote[]>([]);
  const [quoting, setQuoting] = useState(false);
  const { freeShippingFrom, company } = useSite();

  const subtotal = items.reduce((sum, item) => sum + item.qty * item.product.price, 0);
  const quote = quotes.find((item) => item.id === carrier) ?? quotes[0] ?? null;
  const shipping = coupon?.freeShip ? 0 : (quote?.cost ?? 0);
  const total = checkoutTotal(subtotal, shipping, coupon?.discount ?? 0);
  const accountEmail = user?.email ?? "";

  useEffect(() => {
    if (quote && carrier !== quote.id) setCarrier(quote.id);
  }, [quote, carrier]);

  useEffect(() => {
    const cep = digitsOnly(zip);
    if (cep.length !== 8 || !items.length) {
      setQuotes([]);
      setCarrier("");
      return;
    }
    let active = true;
    setQuoting(true);
    void quoteShipping({
      data: {
        zip: cep,
        state,
        subtotal,
        freeFrom: freeShippingFrom,
        products: items.map((item) => ({
          id: item.product.id,
          qty: item.qty,
          price: item.product.price,
          category: item.product.category,
        })),
      },
    })
      .then((result) => {
        if (!active) return;
        setQuotes(result.quotes);
        if (result.quotes[0]) setCarrier(result.quotes[0].id);
        else setCarrier("");
      })
      .catch(() => {
        if (!active) return;
        setQuotes([]);
        setCarrier("");
      })
      .finally(() => {
        if (active) setQuoting(false);
      });
    return () => {
      active = false;
    };
  }, [zip, state, subtotal, freeShippingFrom, items]);

  const fillCep = async (value: string) => {
    const formatted = formatCep(value);
    setZip(formatted);
    if (digitsOnly(formatted).length !== 8) return;
    setCepStatus("Buscando CEP…");
    const found = await fetchCep({ data: formatted });
    if (!found) {
      setCepStatus("CEP não encontrado. Preencha o endereço.");
      return;
    }
    setAddress(found.street);
    setNeighborhood(found.neighborhood);
    setCity(found.city);
    setState(found.state);
    setCepStatus(null);
  };

  return (
    <ShopFrame title="Compra rápida">
      {loading || !ready ? (
        <p className="text-sm text-muted-foreground">Carregando sua sacola…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sua sacola está vazia.</p>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            const mail = (accountEmail || email).trim();
            if (!isValidEmail(mail)) {
              setError("Informe um e-mail válido.");
              return;
            }
            if (!isValidCpf(cpf)) {
              setError("Informe um CPF válido.");
              return;
            }
            if (!quote || !String(quote.id).startsWith("me-")) {
              setError("Informe o CEP e escolha uma transportadora.");
              return;
            }
            setPending(true);
            setError(null);
            void placeOrder({
              data: {
                customer_name: name,
                email: mail,
                cpf,
                phone,
                address_line: address,
                address_number: number,
                complement,
                neighborhood,
                city,
                state,
                zip,
                items: items.map((item) => ({ product_id: item.product.id, qty: item.qty })),
                shipping_carrier: String(quote.id),
                ...(couponCode.trim() ? { coupon: couponCode } : {}),
              },
            }).then((result) => {
              clear();
              if (result.token) sessionStorage.setItem(`js-aromas-order-${result.id}`, result.token);
              void navigate({
                to: "/pedido/$id",
                params: { id: result.id },
                search: { token: result.token ?? "" },
              });
            }).catch((err: unknown) => {
              setPending(false);
              const message = err instanceof Error ? err.message : "";
              setError(
                message.includes("estoque")
                  ? "Algum item ficou sem estoque."
                  : message.toLowerCase().includes("cupom")
                    ? message
                    : message.includes("frete") || message.includes("transportadora") || message.includes("Cotação")
                      ? message
                    : message.includes("Checkout rápido")
                      ? "Checkout rápido indisponível neste ambiente (falta chave de servidor)."
                      : message.includes("dados") || message.includes("produto")
                        ? "Confira os dados e tente de novo."
                        : "Não foi possível registrar o pedido.",
              );
            });
          }}
        >
          <p className="text-sm text-muted-foreground">
            Sem cadastro. Pedimos só o necessário para entregar e emitir a nota.
            {!user && (
              <>
                {" "}Já tem conta?{" "}
                <Link to="/entrar" search={{ redirect: "/checkout" }} className="text-gold-deep underline-offset-4 hover:underline">Entrar</Link>
              </>
            )}
          </p>
          <ul className="space-y-3 text-sm">
            {items.map((item) => (
              <li key={item.product.id} className="flex justify-between gap-4">
                <span>{item.qty}× {item.product.name}</span>
                <span className="text-gold-deep">{formatBRL(item.product.price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between text-sm">
            <span>Subtotal</span>
            <span>{formatBRL(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Frete{quote ? ` · ${quote.name}` : ""}</span>
            <span>{quote ? (shipping === 0 ? "Grátis" : formatBRL(shipping)) : "Informe o CEP"}</span>
          </div>
          {coupon && coupon.discount > 0 && (
            <div className="flex justify-between text-sm text-gold-deep">
              <span>Cupom {coupon.code}</span>
              <span>−{formatBRL(coupon.discount)}</span>
            </div>
          )}
          {quote && (
            <p className="text-xs text-muted-foreground">
              {shipping === 0 ? "Frete grátis neste pedido. " : ""}
              Prazo estimado: {quote.daysMin} a {quote.daysMax} dias úteis após o pagamento.
            </p>
          )}
          <div className="flex justify-between font-serif text-2xl">
            <span>Total</span>
            <span>{formatBRL(total)}</span>
          </div>
          <div className="flex gap-2">
            <Field label="Cupom">
              <input className={fieldClass} value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} placeholder="BEMVINDA" />
            </Field>
            <button
              type="button"
              className="btn-outline-gold mt-6 px-4"
              onClick={() => {
                void previewCoupon({ data: { code: couponCode, subtotal } }).then(setCoupon).catch((err: unknown) => {
                  setCoupon(null);
                  setError(err instanceof Error ? err.message : "Cupom inválido.");
                });
              }}
            >
              Aplicar
            </button>
          </div>
          <Field label="Nome completo">
            <input className={fieldClass} required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          </Field>
          <Field label="E-mail">
            <input
              className={fieldClass}
              type="email"
              required
              value={accountEmail || email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              readOnly={Boolean(accountEmail)}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="CPF">
              <input className={fieldClass} required inputMode="numeric" value={cpf} onChange={(event) => setCpf(formatCpf(event.target.value))} autoComplete="off" />
            </Field>
            <Field label="WhatsApp">
              <input className={fieldClass} required inputMode="tel" value={phone} onChange={(event) => setPhone(formatPhone(event.target.value))} autoComplete="tel" />
            </Field>
          </div>
          <Field label="CEP">
            <input
              className={fieldClass}
              required
              inputMode="numeric"
              value={zip}
              onChange={(event) => {
                const next = formatCep(event.target.value);
                setZip(next);
                if (digitsOnly(next).length === 8) void fillCep(next);
              }}
              onBlur={(event) => void fillCep(event.target.value)}
              autoComplete="postal-code"
            />
          </Field>
          {cepStatus && <p className="text-xs text-muted-foreground">{cepStatus}</p>}
          <Field label="Endereço">
            <input className={fieldClass} required value={address} onChange={(event) => setAddress(event.target.value)} autoComplete="address-line1" />
          </Field>
          <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
            <Field label="Número">
              <input className={fieldClass} required value={number} onChange={(event) => setNumber(event.target.value)} autoComplete="address-line2" />
            </Field>
            <Field label="Complemento">
              <input className={fieldClass} value={complement} onChange={(event) => setComplement(event.target.value)} placeholder="Apto, bloco (opcional)" />
            </Field>
          </div>
          <Field label="Bairro">
            <input className={fieldClass} required value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-[1fr_6rem]">
            <Field label="Cidade">
              <input className={fieldClass} required value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" />
            </Field>
            <Field label="UF">
              <select className={fieldClass} required value={state} onChange={(event) => setState(event.target.value)} autoComplete="address-level1">
                <option value="">UF</option>
                {BRAZIL_STATES.map((uf) => (
                  <option key={uf} value={uf}>{uf}</option>
                ))}
              </select>
            </Field>
          </div>
          {quoting && (
            <p className="text-xs text-muted-foreground">Consultando frete no Melhor Envio…</p>
          )}
          {!quoting && digitsOnly(zip).length === 8 && quotes.length === 0 && (
            <p className="text-sm text-destructive">
              Não encontramos frete para este CEP. Confira o endereço ou tente de novo em instantes.
            </p>
          )}
          {quotes.length > 0 && (
            <fieldset className="space-y-3">
              <legend className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">Transportadora</legend>
              <p className="text-xs text-muted-foreground">
                Sai de {company.originCity || ORIGIN.city}/{ORIGIN.state} · CEP{" "}
                {formatCep(company.originCep || ORIGIN.cep)} · cotação Melhor Envio
              </p>
              {quotes.map((option) => {
                const price = coupon?.freeShip ? 0 : option.cost;
                const selected = (quote?.id ?? carrier) === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start justify-between gap-4 rounded-md border px-4 py-3 ${selected ? "border-gold bg-gold/10" : "border-gold/20"}`}
                  >
                    <span className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="carrier"
                        className="mt-1"
                        checked={selected}
                        onChange={() => setCarrier(option.id)}
                      />
                      <span>
                        <span className="block text-sm">{option.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {(option.hint ? `${option.hint} · ` : "") +
                            `${option.daysMin} a ${option.daysMax} dias úteis`}
                        </span>
                      </span>
                    </span>
                    <span className="text-sm text-gold-deep">
                      {price === 0 ? "Grátis" : formatBRL(price)}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>
            {pending ? "Registrando…" : "Ir para o pagamento"}
          </button>
        </form>
      )}
    </ShopFrame>
  );
}
