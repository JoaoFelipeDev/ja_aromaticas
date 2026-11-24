import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { QuotePrint } from "@/components/admin/quote-print";
import { AdminShell, Field, MoneyInput, StatusBadge, fieldClass } from "@/components/admin/ui";
import {
  convertQuote,
  loadQuote,
  saveQuote,
  setQuoteStatus,
  type QuoteInput,
} from "@/lib/admin/api";
import {
  canShareQuotePdf,
  downloadQuotePdf,
  renderQuotePdf,
  sendQuotePdfOnWhatsApp,
} from "@/lib/admin/quote-pdf";
import {
  convertQuoteError,
  quotePdfFilename,
  quoteStatusLabel,
  quoteStockGaps,
  quoteTotals,
  quoteWhatsAppCaption,
  quoteWhatsAppUrl,
  usableQuoteItems,
  type QuoteItemInput,
  type QuoteSendChannel,
} from "@/lib/admin/quote";
import { composerPrice, composerTotalCost, type ComposerLine } from "@/lib/admin/quote-composer";
import type { Quote } from "@/lib/admin/types";
import { formatBRL } from "@/data/mock";
import { digitsOnly, formatCep, formatCpfCnpj, formatPhone, isValidEmail } from "@/lib/brazil";
import { fetchCep } from "@/lib/cep";
import {
  BRAZIL_STATES,
  SHIPPING_CARRIERS,
  isCarrierId,
  shippingForCarrier,
  type CarrierId,
} from "@/lib/shipping";

export const Route = createFileRoute("/admin/orcamentos/$id")({
  validateSearch: (search: Record<string, unknown>): { imprimir?: boolean } => {
    const imprimir =
      search.imprimir === true || search.imprimir === "true" || search.imprimir === "1";
    return imprimir ? { imprimir: true } : {};
  },
  loader: ({ params }) => loadQuote({ data: params.id }),
  head: () => ({ meta: [{ title: "Orçamento — Admin JS Aromas" }] }),
  component: Orcamento,
});

function toInput(quote: Quote): QuoteInput {
  return {
    id: quote.id,
    company_name: quote.company_name,
    contact_name: quote.contact_name,
    email: quote.email,
    phone: quote.phone,
    cnpj: quote.cnpj,
    address_line: quote.address_line,
    address_number: quote.address_number,
    complement: quote.complement ?? "",
    neighborhood: quote.neighborhood,
    city: quote.city,
    state: quote.state,
    zip: quote.zip,
    note: quote.note ?? "",
    shipping_cost: quote.shipping_cost,
    shipping_carrier: quote.shipping_carrier,
    discount: quote.discount,
    valid_until: quote.valid_until,
    items: quote.quote_items.map((item) => ({
      product_id: item.product_id ?? "",
      name: item.name,
      unit_price: item.unit_price,
      qty: item.qty,
    })),
  };
}

function carrierIdOf(value: string | null): CarrierId | "" {
  if (!value) return "";
  if (isCarrierId(value)) return value;
  return SHIPPING_CARRIERS.find((item) => item.name === value)?.id ?? "";
}

function Orcamento() {
  const { quote, products, supplies, units } = Route.useLoaderData();
  const { imprimir } = Route.useSearch();
  const router = useRouter();
  const [form, setForm] = useState<QuoteInput | null>(quote ? toInput(quote) : null);
  const [status, setStatus] = useState(quote?.status ?? "rascunho");
  const [orderId, setOrderId] = useState(quote?.order_id ?? null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [pick, setPick] = useState("");
  const [customName, setCustomName] = useState("");
  const [customQty, setCustomQty] = useState(1);
  const [customPrice, setCustomPrice] = useState(0);
  const [composerName, setComposerName] = useState("");
  const [composerLines, setComposerLines] = useState<ComposerLine[]>([]);
  const [composerSupply, setComposerSupply] = useState(supplies[0]?.id ?? "");
  const [composerQty, setComposerQty] = useState(1);
  const [composerMargin, setComposerMargin] = useState(40);
  const composerCost = useMemo(
    () => composerTotalCost(composerLines, supplies),
    [composerLines, supplies],
  );
  const composerFinalPrice = useMemo(
    () => composerPrice(composerCost, composerMargin),
    [composerCost, composerMargin],
  );
  const [cepStatus, setCepStatus] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const printRef = useRef<HTMLElement>(null);
  const locked = status === "convertido" || status === "recusado";
  const itemsReady = useMemo(() => {
    const name = customName.trim();
    const extra = name ? [{ product_id: "", name, unit_price: customPrice, qty: customQty }] : [];
    return usableQuoteItems([...(form?.items ?? []), ...extra]);
  }, [form?.items, customName, customPrice, customQty]);
  const totals = useMemo(
    () => quoteTotals(itemsReady, form?.shipping_cost ?? 0, form?.discount ?? 0),
    [itemsReady, form?.shipping_cost, form?.discount],
  );
  const carrier = carrierIdOf(form?.shipping_carrier ?? null);
  const shippingOptions =
    form?.state.length === 2
      ? SHIPPING_CARRIERS.map((item) => shippingForCarrier(item.id, form.state, totals.subtotal))
      : [];
  const gaps = quoteStockGaps(itemsReady, products);

  if (!quote || !form) {
    return (
      <AdminShell title="Orçamento">
        <p>Orçamento não encontrado.</p>
      </AdminShell>
    );
  }

  if (imprimir) {
    return (
      <div className="min-h-screen bg-ivory p-6 text-cafe">
        <div className="mx-auto mb-6 flex max-w-3xl flex-wrap gap-3 print:hidden">
          <Link
            to="/admin/orcamentos/$id"
            params={{ id: quote.id }}
            className="btn-outline-gold px-4 py-2"
          >
            Voltar
          </Link>
          <button type="button" className="btn-gold px-4 py-2" onClick={() => window.print()}>
            Imprimir / salvar PDF
          </button>
        </div>
        <QuotePrint
          ref={printRef}
          quote={{
            ...form,
            id: quote.id,
            created_at: quote.created_at,
            subtotal: totals.subtotal,
            total: totals.total,
            items: itemsReady,
          }}
          products={products}
        />
      </div>
    );
  }

  const patch = (partial: Partial<QuoteInput>) => setForm({ ...form, ...partial });

  const persist = () =>
    saveQuote({
      data: { ...form, items: itemsReady },
    }).then((result) => {
      if (customName.trim()) {
        patch({
          items: [
            ...form.items,
            {
              product_id: "",
              name: customName.trim(),
              unit_price: customPrice,
              qty: customQty,
            },
          ],
        });
        setCustomName("");
        setCustomQty(1);
        setCustomPrice(0);
      }
      return result;
    });

  const printQuote = {
    ...form,
    id: quote.id,
    created_at: quote.created_at,
    subtotal: totals.subtotal,
    total: totals.total,
    items: itemsReady,
  };

  const act = async (next: Quote["status"], channel?: QuoteSendChannel) => {
    setPending(true);
    setMessage(null);
    try {
      let whatsappMode: "shared" | "downloaded" | null = null;
      if (next === "enviado") {
        const items = itemsReady;
        if (!form.company_name.trim() || items.length === 0) {
          setMessage("Preencha empresa e ao menos um item antes de enviar.");
          return;
        }
        if (channel === "whatsapp") {
          const caption = quoteWhatsAppCaption({
            company_name: form.company_name,
            contact_name: form.contact_name,
          });
          const url = quoteWhatsAppUrl(form.phone, caption);
          if (!url) {
            setMessage("Informe o WhatsApp do contato, com DDD.");
            return;
          }
          if (!printRef.current) {
            setMessage("Não montou o PDF. Recarregue a página e tente de novo.");
            return;
          }
          if (!canShareQuotePdf()) {
            window.open(url, "_blank", "noopener,noreferrer");
          }
          try {
            setMessage("Preparando o PDF…");
            const blob = await renderQuotePdf(printRef.current);
            whatsappMode = await sendQuotePdfOnWhatsApp({
              blob,
              filename: quotePdfFilename(form.company_name),
              message: caption,
            });
          } catch (error) {
            if (error instanceof Error && error.name === "AbortError") {
              setMessage("Envio pelo WhatsApp cancelado.");
              return;
            }
            throw error;
          }
        } else if (!isValidEmail(form.email)) {
          setMessage("Preencha um e-mail válido antes de enviar.");
          return;
        }
      }
      if (!locked) await persist();
      await setQuoteStatus({
        data: { id: quote.id, status: next, ...(channel ? { channel } : {}) },
      });
      setStatus(next);
      setMessage(
        next === "enviado"
          ? channel === "whatsapp"
            ? whatsappMode === "shared"
              ? "Share aberto com o PDF. Escolha WhatsApp e envie."
              : "O PDF baixou. No WhatsApp, clique no clipe e anexe o arquivo. A mensagem já vai preenchida."
            : "Orçamento enviado por e-mail."
          : `Status: ${quoteStatusLabel[next]}.`,
      );
      await router.invalidate();
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Não atualizou.");
    } finally {
      setPending(false);
    }
  };

  return (
    <AdminShell
      title={form.company_name || "Novo orçamento"}
      actions={<StatusBadge status={status} />}
    >
      <p className="mb-6">
        <Link to="/admin/orcamentos" className="text-sm text-gold-deep">
          ← Orçamentos
        </Link>
      </p>
      <div className="pointer-events-none fixed left-[-120vw] top-0 w-[794px] bg-ivory" aria-hidden>
        <QuotePrint ref={printRef} quote={printQuote} products={products} />
      </div>
      <form
        className="grid gap-8 lg:grid-cols-[1fr_20rem]"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          void persist()
            .then(() => setMessage("Orçamento salvo."))
            .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Não salvou."))
            .finally(() => setPending(false));
        }}
      >
        <div className="space-y-8">
          <section className="grid gap-3 md:grid-cols-2">
            <Field label="Empresa">
              <input
                className={fieldClass}
                required
                disabled={locked}
                value={form.company_name}
                onChange={(event) => patch({ company_name: event.target.value })}
              />
            </Field>
            <Field label="Contato">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.contact_name}
                onChange={(event) => patch({ contact_name: event.target.value })}
              />
            </Field>
            <Field label="E-mail">
              <input
                className={fieldClass}
                type="email"
                required
                disabled={locked}
                value={form.email}
                onChange={(event) => patch({ email: event.target.value })}
              />
            </Field>
            <Field label="WhatsApp">
              <input
                className={fieldClass}
                disabled={locked}
                value={formatPhone(form.phone)}
                onChange={(event) => patch({ phone: digitsOnly(event.target.value) })}
              />
            </Field>
            <Field label="CNPJ ou CPF">
              <input
                className={fieldClass}
                disabled={locked}
                value={formatCpfCnpj(form.cnpj)}
                onChange={(event) => patch({ cnpj: digitsOnly(event.target.value) })}
              />
            </Field>
            <Field label="Validade">
              <input
                className={fieldClass}
                type="date"
                disabled={locked}
                value={form.valid_until ?? ""}
                onChange={(event) => patch({ valid_until: event.target.value || null })}
              />
            </Field>
          </section>
          <section className="grid gap-3 md:grid-cols-2">
            <Field label="CEP">
              <input
                className={fieldClass}
                disabled={locked}
                value={formatCep(form.zip)}
                onChange={(event) => patch({ zip: digitsOnly(event.target.value) })}
                onBlur={() => {
                  if (digitsOnly(form.zip).length !== 8) return;
                  void fetchCep({ data: form.zip }).then((found) => {
                    if (!found) {
                      setCepStatus("CEP não encontrado. Preencha o endereço.");
                      return;
                    }
                    patch({
                      address_line: found.street || form.address_line,
                      neighborhood: found.neighborhood || form.neighborhood,
                      city: found.city,
                      state: found.state,
                    });
                    setCepStatus(null);
                  });
                }}
              />
            </Field>
            <Field label="UF">
              <select
                className={fieldClass}
                disabled={locked}
                value={form.state}
                onChange={(event) => patch({ state: event.target.value })}
              >
                <option value="">Selecione</option>
                {BRAZIL_STATES.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Endereço">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.address_line}
                onChange={(event) => patch({ address_line: event.target.value })}
              />
            </Field>
            <Field label="Número">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.address_number}
                onChange={(event) => patch({ address_number: event.target.value })}
              />
            </Field>
            <Field label="Complemento">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.complement}
                onChange={(event) => patch({ complement: event.target.value })}
              />
            </Field>
            <Field label="Bairro">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.neighborhood}
                onChange={(event) => patch({ neighborhood: event.target.value })}
              />
            </Field>
            <Field label="Cidade">
              <input
                className={fieldClass}
                disabled={locked}
                value={form.city}
                onChange={(event) => patch({ city: event.target.value })}
              />
            </Field>
            {cepStatus && (
              <p className="md:col-span-2 text-sm text-muted-foreground">{cepStatus}</p>
            )}
          </section>
          <section>
            <p className="eyebrow mb-3">Itens</p>
            {!locked && (
              <div className="mb-4 flex gap-2">
                <select
                  className={fieldClass}
                  value={pick}
                  onChange={(event) => setPick(event.target.value)}
                >
                  <option value="">Adicionar do catálogo</option>
                  {products
                    .filter((product) => product.active)
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} · {formatBRL(product.price)}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="btn-outline-gold px-4"
                  onClick={() => {
                    const product = products.find((item) => item.id === pick);
                    if (!product) return;
                    const existing = form.items.find((item) => item.product_id === product.id);
                    const items: QuoteItemInput[] = existing
                      ? form.items.map((item) =>
                          item.product_id === product.id ? { ...item, qty: item.qty + 1 } : item,
                        )
                      : [
                          ...form.items,
                          {
                            product_id: product.id,
                            name: product.name,
                            unit_price: product.price,
                            qty: 1,
                          },
                        ];
                    patch({ items });
                    setPick("");
                  }}
                >
                  Adicionar
                </button>
              </div>
            )}
            {!locked && (
              <div className="mb-4 grid gap-2 rounded-lg border border-gold/20 p-3 md:grid-cols-[1fr_6rem_7rem_auto]">
                <Field label="Item avulso (sem cadastro)">
                  <input
                    className={fieldClass}
                    placeholder="Velvet natalina, kit personalizado…"
                    value={customName}
                    onChange={(event) => setCustomName(event.target.value)}
                  />
                </Field>
                <Field label="Qtd">
                  <input
                    className={fieldClass}
                    type="number"
                    min={1}
                    value={customQty}
                    onChange={(event) => setCustomQty(Math.max(1, Number(event.target.value) || 1))}
                  />
                </Field>
                <Field label="Preço">
                  <MoneyInput value={customPrice} onChange={(next) => setCustomPrice(next ?? 0)} />
                </Field>
                <button
                  type="button"
                  className="btn-outline-gold self-end px-4 py-2"
                  onClick={() => {
                    const name = customName.trim();
                    if (!name) return;
                    patch({
                      items: [
                        ...form.items,
                        { product_id: "", name, unit_price: customPrice, qty: customQty },
                      ],
                    });
                    setCustomName("");
                    setCustomQty(1);
                    setCustomPrice(0);
                  }}
                >
                  Incluir
                </button>
              </div>
            )}
            {!locked && supplies.length > 0 && (
              <div className="mb-4 space-y-3 rounded-lg border border-gold/20 p-3">
                <Field label="Montar com insumos (sem cadastrar produto)">
                  <input
                    className={fieldClass}
                    placeholder="Vela personalizada de Natal"
                    value={composerName}
                    onChange={(event) => setComposerName(event.target.value)}
                  />
                </Field>
                <div className="grid gap-2 md:grid-cols-[1fr_6rem_auto]">
                  <select
                    className={fieldClass}
                    value={composerSupply}
                    onChange={(event) => setComposerSupply(event.target.value)}
                  >
                    {supplies.map((supply) => (
                      <option key={supply.id} value={supply.id}>
                        {supply.name} · {formatBRL(supply.unit_cost)}/{supply.unit_type}
                      </option>
                    ))}
                  </select>
                  <input
                    className={fieldClass}
                    type="number"
                    min={0}
                    step="0.01"
                    value={composerQty}
                    onChange={(event) =>
                      setComposerQty(Math.max(0, Number(event.target.value) || 0))
                    }
                  />
                  <button
                    type="button"
                    className="btn-outline-gold px-4 py-2"
                    onClick={() => {
                      if (!composerSupply || composerQty <= 0) return;
                      setComposerLines((lines) => [
                        ...lines,
                        { supply_id: composerSupply, quantity_used: composerQty },
                      ]);
                      setComposerQty(1);
                    }}
                  >
                    Adicionar insumo
                  </button>
                </div>
                {composerLines.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {composerLines.map((line, index) => {
                      const supply = supplies.find((item) => item.id === line.supply_id);
                      const unit = units.find((item) => item.code === supply?.unit_type);
                      return (
                        <li
                          key={`${line.supply_id}-${index}`}
                          className="flex items-center justify-between gap-3"
                        >
                          <span>
                            {line.quantity_used} {unit?.code ?? supply?.unit_type} de{" "}
                            {supply?.name ?? "insumo"}
                          </span>
                          <span className="flex items-center gap-3">
                            {formatBRL((supply?.unit_cost ?? 0) * line.quantity_used)}
                            <button
                              type="button"
                              className="text-xs text-rose-700"
                              onClick={() =>
                                setComposerLines((lines) => lines.filter((_, i) => i !== index))
                              }
                            >
                              Tirar
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="flex flex-wrap items-end gap-4">
                  <Field label="Margem de lucro (%)">
                    <input
                      className={`${fieldClass} w-28`}
                      type="number"
                      min={0}
                      step="1"
                      value={composerMargin}
                      onChange={(event) =>
                        setComposerMargin(Math.max(0, Number(event.target.value) || 0))
                      }
                    />
                  </Field>
                  <p className="text-sm text-muted-foreground">
                    Custo {formatBRL(composerCost)} · Preço sugerido{" "}
                    <strong className="text-foreground">{formatBRL(composerFinalPrice)}</strong>
                  </p>
                  <button
                    type="button"
                    className="btn-gold ml-auto px-4 py-2"
                    disabled={!composerName.trim() || composerLines.length === 0}
                    onClick={() => {
                      const name = composerName.trim();
                      if (!name || composerLines.length === 0) return;
                      patch({
                        items: [
                          ...form.items,
                          { product_id: "", name, unit_price: composerFinalPrice, qty: 1 },
                        ],
                      });
                      setComposerName("");
                      setComposerLines([]);
                      setComposerMargin(40);
                    }}
                  >
                    Incluir no orçamento
                  </button>
                </div>
              </div>
            )}
            <ul className="space-y-3">
              {form.items.map((item, index) => (
                <li
                  key={`${item.product_id || "avulso"}-${item.name}-${index}`}
                  className="grid items-end gap-2 rounded-lg border border-gold/20 p-3 md:grid-cols-[1fr_6rem_7rem_auto]"
                >
                  <div>
                    <p className="text-sm">{item.name}</p>
                    {!item.product_id ? (
                      <p className="text-xs text-muted-foreground">Avulso · não vai à vitrine</p>
                    ) : null}
                  </div>
                  <Field label="Qtd">
                    <input
                      className={fieldClass}
                      type="number"
                      min={1}
                      disabled={locked}
                      value={item.qty}
                      onChange={(event) => {
                        const qty = Math.max(1, Number(event.target.value) || 1);
                        patch({
                          items: form.items.map((row, i) => (i === index ? { ...row, qty } : row)),
                        });
                      }}
                    />
                  </Field>
                  <Field label="Preço">
                    <MoneyInput
                      disabled={locked}
                      value={item.unit_price}
                      onChange={(next) => {
                        patch({
                          items: form.items.map((row, i) =>
                            i === index ? { ...row, unit_price: next ?? 0 } : row,
                          ),
                        });
                      }}
                    />
                  </Field>
                  {!locked && (
                    <button
                      type="button"
                      className="mb-2 text-sm text-rose-700"
                      onClick={() => patch({ items: form.items.filter((_, i) => i !== index) })}
                    >
                      Tirar
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {form.items.length === 0 && !customName.trim() && (
              <p className="text-sm text-muted-foreground">
                Inclua do catálogo ou um item avulso (nome, quantidade e preço). O preço pode ser
                especial.
              </p>
            )}
          </section>
          <Field label="Observação">
            <textarea
              className={fieldClass}
              rows={3}
              disabled={locked}
              value={form.note}
              onChange={(event) => patch({ note: event.target.value })}
            />
          </Field>
        </div>
        <aside className="space-y-4 rounded-lg border border-gold/20 p-4 h-fit">
          <p className="eyebrow">Valores</p>
          <div className="space-y-2">
            {shippingOptions.map((option) => (
              <label key={option.id} className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="carrier"
                  disabled={locked}
                  checked={carrier === option.id}
                  onChange={() =>
                    patch({
                      shipping_carrier:
                        SHIPPING_CARRIERS.find((item) => item.id === option.id)?.name ?? option.id,
                      shipping_cost: option.cost,
                    })
                  }
                />
                <span>
                  {option.name} · {option.free ? "grátis" : formatBRL(option.cost)}
                  <span className="block text-xs text-muted-foreground">
                    {option.daysMin} a {option.daysMax} dias
                  </span>
                </span>
              </label>
            ))}
            {form.state.length !== 2 && (
              <p className="text-xs text-muted-foreground">Informe a UF para sugerir o frete.</p>
            )}
          </div>
          <Field label="Frete">
            <MoneyInput
              disabled={locked}
              value={form.shipping_cost}
              onChange={(next) => patch({ shipping_cost: next ?? 0 })}
            />
          </Field>
          <Field label="Desconto">
            <MoneyInput
              disabled={locked}
              value={form.discount}
              onChange={(next) => patch({ discount: next ?? 0 })}
            />
          </Field>
          <p className="text-sm">Subtotal {formatBRL(totals.subtotal)}</p>
          <p className="font-serif text-2xl">Total {formatBRL(totals.total)}</p>
          {gaps.length > 0 && (
            <p className="text-sm text-amber-800">
              Estoque atual não cobre o pedido. Gera mesmo assim como encomenda e produza o lote:{" "}
              {gaps.map((gap) => `${gap.missing}× ${gap.name}`).join(", ")}.
            </p>
          )}
          {message && (
            <p
              className={`text-sm ${message.toLowerCase().includes("não") || message.toLowerCase().includes("falta") || message.toLowerCase().includes("preencha") || message.toLowerCase().includes("informe") || message.toLowerCase().includes("ligado") ? "text-destructive" : ""}`}
            >
              {message}
            </p>
          )}
          {!locked && (
            <button className="btn-gold w-full py-3 disabled:opacity-50" disabled={pending}>
              {pending ? "Salvando…" : "Salvar"}
            </button>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className="btn-outline-gold py-2 disabled:opacity-50"
              disabled={pending}
              onClick={() => {
                if (!printRef.current) {
                  setMessage("Não montou o PDF. Recarregue a página e tente de novo.");
                  return;
                }
                setPending(true);
                void downloadQuotePdf(printRef.current, quotePdfFilename(form.company_name))
                  .then(() => setMessage("PDF baixado."))
                  .catch((err: unknown) =>
                    setMessage(err instanceof Error ? err.message : "Não gerou o PDF."),
                  )
                  .finally(() => setPending(false));
              }}
            >
              Baixar PDF
            </button>
            {(status === "rascunho" || status === "enviado") && (
              <div className="space-y-2">
                <p className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">
                  Enviar orçamento
                </p>
                <button
                  type="button"
                  className="btn-outline-gold w-full py-2 disabled:opacity-50"
                  disabled={pending}
                  onClick={() => void act("enviado", "email")}
                >
                  Por e-mail
                </button>
                <button
                  type="button"
                  className="btn-gold w-full py-2 disabled:opacity-50"
                  disabled={pending}
                  onClick={() => void act("enviado", "whatsapp")}
                >
                  PDF no WhatsApp
                </button>
                <p className="text-xs text-muted-foreground">
                  Abre o Share com o PDF. Escolha WhatsApp para enviar.
                </p>
              </div>
            )}
            {status === "enviado" && (
              <button
                type="button"
                className="btn-outline-gold py-2 disabled:opacity-50"
                disabled={pending}
                onClick={() => void act("aceito")}
              >
                Marcar aceito
              </button>
            )}
            {(status === "enviado" || status === "aceito") && (
              <button
                type="button"
                className="btn-gold py-2 disabled:opacity-50"
                disabled={pending}
                onClick={() => {
                  setPending(true);
                  setMessage(null);
                  void persist()
                    .then(() => convertQuote({ data: quote.id }))
                    .then((result) => {
                      setStatus("convertido");
                      setOrderId(result.orderId);
                      setPaymentUrl(result.paymentUrl);
                      const produce = result.shortages.length
                        ? ` Produza ${result.shortages.map((gap) => `${gap.missing}× ${gap.name}`).join(", ")}.`
                        : "";
                      setMessage(`Pedido gerado. Ele aparece em Pedidos.${produce}`);
                    })
                    .catch((err: unknown) =>
                      setMessage(
                        convertQuoteError(err instanceof Error ? err.message : "Não converteu."),
                      ),
                    )
                    .finally(() => setPending(false));
                }}
              >
                Gerar pedido e pagamento
              </button>
            )}
            {(status === "rascunho" || status === "enviado" || status === "aceito") && (
              <button
                type="button"
                className="text-sm text-rose-700"
                disabled={pending}
                onClick={() => void act("recusado")}
              >
                Recusar
              </button>
            )}
          </div>
          {orderId && (
            <p className="text-sm">
              Pedido:{" "}
              <Link to="/admin/pedidos/$id" params={{ id: orderId }} className="text-gold-deep">
                abrir
              </Link>
            </p>
          )}
          {paymentUrl && (
            <p className="text-sm">
              <a href={paymentUrl} className="text-gold-deep" target="_blank" rel="noreferrer">
                Link de pagamento
              </a>
            </p>
          )}
        </aside>
      </form>
    </AdminShell>
  );
}
