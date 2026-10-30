import { formatBRL } from "@/data/mock";
import logo from "@/assets/logo.png";
import { company } from "@/lib/site";
import { formatCep, formatCpfCnpj, formatPhone } from "@/lib/brazil";

export function QuotePrint({
  quote,
}: {
  quote: {
    company_name: string;
    contact_name: string;
    email: string;
    phone: string;
    cnpj: string;
    address_line: string;
    address_number: string;
    complement: string | null | undefined;
    neighborhood: string;
    city: string;
    state: string;
    zip: string;
    note: string | null | undefined;
    shipping_cost: number;
    shipping_carrier: string | null;
    discount: number;
    subtotal: number;
    total: number;
    valid_until: string | null;
    items: Array<{ name: string; qty: number; unit_price: number }>;
  };
}) {
  const valid = quote.valid_until
    ? new Date(`${quote.valid_until}T12:00:00`).toLocaleDateString("pt-BR")
    : null;
  return (
    <article className="mx-auto max-w-3xl bg-ivory px-8 py-10 text-cafe print:max-w-none print:px-0 print:py-0">
      <header className="flex items-start justify-between gap-6 border-b border-gold/30 pb-6">
        <img src={logo} alt="JS Aromas" className="h-16" />
        <div className="text-right text-sm">
          <p className="font-serif text-2xl">Orçamento</p>
          {valid && <p className="mt-1 text-muted-foreground">Válido até {valid}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{company.email}</p>
          <p className="text-xs text-muted-foreground">{company.address}</p>
        </div>
      </header>
      <section className="mt-6 grid gap-1 text-sm">
        <p className="font-serif text-3xl">{quote.company_name}</p>
        {quote.contact_name && <p>{quote.contact_name}</p>}
        {quote.email && <p>{quote.email}</p>}
        {quote.phone && <p>{formatPhone(quote.phone)}</p>}
        {quote.cnpj && <p>CNPJ/CPF {formatCpfCnpj(quote.cnpj)}</p>}
        <p>
          {quote.address_line}, {quote.address_number}
          {quote.complement ? ` ${quote.complement}` : ""} — {quote.neighborhood}
        </p>
        <p>
          {quote.city}/{quote.state} · {formatCep(quote.zip)}
        </p>
      </section>
      <table className="mt-8 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Item</th>
            <th>Qtd</th>
            <th>Unitário</th>
            <th className="text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {quote.items.map((item, index) => (
            <tr key={`${item.name}-${index}`} className="border-t border-gold/20">
              <td className="py-3">{item.name}</td>
              <td>{item.qty}</td>
              <td>{formatBRL(item.unit_price)}</td>
              <td className="text-right">{formatBRL(item.unit_price * item.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 space-y-1 text-sm">
        <p>Subtotal {formatBRL(quote.subtotal)}</p>
        <p>Frete{quote.shipping_carrier ? ` · ${quote.shipping_carrier}` : ""} {quote.shipping_cost === 0 ? "a combinar / grátis" : formatBRL(quote.shipping_cost)}</p>
        {quote.discount > 0 && <p>Desconto −{formatBRL(quote.discount)}</p>}
        <p className="font-serif text-3xl">Total {formatBRL(quote.total)}</p>
      </div>
      {quote.note && <p className="mt-6 text-sm">{quote.note}</p>}
      <p className="mt-10 text-xs text-muted-foreground">JS Aromas · velas artesanais · {company.originCity}, RS</p>
    </article>
  );
}
