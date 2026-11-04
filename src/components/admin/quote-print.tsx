import { forwardRef } from "react";
import { formatBRL } from "@/data/mock";
import logo from "@/assets/logo.png";
import { categoryMeta, type CategorySlug } from "@/lib/site";
import { useSite } from "@/components/shop/site";
import { digitsOnly, formatCnpj } from "@/lib/brazil";

type QuoteItem = { product_id?: string | null; name: string; qty: number; unit_price: number };

export const QuotePrint = forwardRef<
  HTMLElement,
  {
    quote: {
      id?: string;
      company_name: string;
      note: string | null | undefined;
      shipping_cost: number;
      shipping_carrier: string | null;
      discount: number;
      subtotal: number;
      total: number;
      valid_until: string | null;
      created_at?: string;
      items: QuoteItem[];
    };
    products?: Array<{ id: string; category?: string | null }>;
  }
>(function QuotePrint({ quote, products = [] }, ref) {
  const { company } = useSite();
  const valid = quote.valid_until
    ? new Date(`${quote.valid_until}T12:00:00`).toLocaleDateString("pt-BR")
    : null;
  const emissao = new Date(quote.created_at ?? Date.now()).toLocaleDateString("pt-BR");
  const numero = (quote.id ?? "").replace(/-/g, "").slice(0, 6).toUpperCase() || "000000";
  const cnpjDigits = digitsOnly(company.cnpj ?? "");
  const cnpjLabel =
    cnpjDigits.length === 14 ? formatCnpj(cnpjDigits) : cnpjDigits.length > 0 ? company.cnpj : null;

  const categoryFor = (item: QuoteItem) => {
    if (!item.product_id) return null;
    const product = products.find((candidate) => candidate.id === item.product_id);
    const slug = product?.category as CategorySlug | undefined;
    return slug ? (categoryMeta[slug]?.name ?? null) : null;
  };

  return (
    <article ref={ref} className="mx-auto max-w-3xl bg-ivory text-cafe print:max-w-none">
      <div className="h-2 bg-gold-deep" />
      <div className="px-8 py-8 print:px-10">
        <header className="flex items-start justify-between gap-6 border-b border-nude pb-6">
          <img src={logo} alt={company.name} className="h-28 shrink-0" />
          <div className="pt-1 text-right">
            <p className="eyebrow">{company.name}</p>
            <p className="font-serif text-4xl leading-tight">Orçamento</p>
            <p className="mt-2 text-sm text-muted-foreground">Uma proposta preparada para você.</p>
            {cnpjLabel && <p className="mt-1 text-sm font-semibold">CNPJ {cnpjLabel}</p>}
          </div>
        </header>

        <div className="flex items-center justify-between py-4 text-xs">
          <p className="eyebrow">Orçamento</p>
          <p className="text-muted-foreground">
            Nº {numero} &nbsp;|&nbsp; Emissão: {emissao}
          </p>
        </div>

        <section className="flex items-start justify-between gap-6 border-t border-nude pt-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Preparado para
            </p>
            <p className="font-serif text-3xl leading-tight">{quote.company_name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Confira os detalhes e as condições do seu pedido.
            </p>
          </div>
          {valid && (
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Validade da proposta
              </p>
              <p className="font-serif text-2xl font-semibold leading-tight">{valid}</p>
            </div>
          )}
        </section>

        <table className="mt-7 w-full text-left text-sm">
          <thead>
            <tr className="bg-nude/50 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <th className="rounded-l-md py-3 pl-4">Descrição</th>
              <th className="py-3 text-right">Qtd.</th>
              <th className="py-3 text-right">Unitário</th>
              <th className="rounded-r-md py-3 pr-4 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((item, index) => {
              const category = categoryFor(item);
              return (
                <tr key={`${item.name}-${index}`} className="border-b border-nude/60">
                  <td className="py-4 pl-4">
                    <p className="font-semibold">{item.name}</p>
                    {category && <p className="text-xs text-muted-foreground">{category}</p>}
                  </td>
                  <td className="py-4 text-right align-top">{item.qty}</td>
                  <td className="py-4 text-right align-top">{formatBRL(item.unit_price)}</td>
                  <td className="py-4 pr-4 text-right align-top font-semibold">
                    {formatBRL(item.unit_price * item.qty)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-6 ml-auto w-full max-w-xs space-y-2 text-sm">
          <p className="flex justify-between text-muted-foreground">
            <span>Produtos</span>
            <span>{formatBRL(quote.subtotal)}</span>
          </p>
          <p className="flex justify-between text-muted-foreground">
            <span>Frete{quote.shipping_carrier ? ` · ${quote.shipping_carrier}` : ""}</span>
            <span>
              {quote.shipping_cost === 0 ? "a combinar / grátis" : formatBRL(quote.shipping_cost)}
            </span>
          </p>
          {quote.discount > 0 && (
            <p className="flex justify-between text-muted-foreground">
              <span>Desconto</span>
              <span>−{formatBRL(quote.discount)}</span>
            </p>
          )}
          <div className="flex items-center justify-between rounded-lg bg-cafe px-4 py-3 text-ivory">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Valor total</p>
            <p className="font-serif text-2xl font-semibold">{formatBRL(quote.total)}</p>
          </div>
        </div>

        <section className="mt-8 border-t border-nude pt-5">
          <p className="eyebrow">Condições do pedido</p>
          <div className="gold-line mt-3" />
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="font-semibold">Pagamento</p>
              <p className="text-muted-foreground">A combinar.</p>
            </div>
            <div>
              <p className="font-semibold">Produção e entrega</p>
              <p className="text-muted-foreground">Prazo a confirmar conforme o pedido.</p>
            </div>
          </div>
        </section>

        <div className="mt-6 rounded-xl bg-nude/50 px-6 py-5">
          <p className="font-serif text-xl">Vamos preparar seu pedido?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Para aprovar ou ajustar algum detalhe, responda à mensagem enviada pelo nosso
            atendimento.
          </p>
          {quote.note && <p className="mt-3 text-sm">{quote.note}</p>}
        </div>

        <p className="mt-6 text-center font-serif text-lg italic text-gold-deep">
          Obrigada pela confiança!
        </p>

        <footer className="mt-8 border-t border-nude pt-5 text-center text-xs text-muted-foreground">
          <p className="font-semibold text-cafe">{company.name.toUpperCase()}</p>
          <p className="mt-1">Nome empresarial: {company.legalName}</p>
          {cnpjLabel && <p>CNPJ: {cnpjLabel}</p>}
          <p className="mt-3">
            {company.email} · {company.instagramHandle}
          </p>
        </footer>
      </div>
    </article>
  );
});
