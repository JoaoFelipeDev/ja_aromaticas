import { formatBRL } from "@/data/mock";
import { roundMoney } from "@/lib/admin/money";
import { toWhatsAppPhone } from "@/lib/brazil";

export type QuoteStatus = "rascunho" | "enviado" | "aceito" | "convertido" | "recusado";
export type QuoteSendChannel = "email" | "whatsapp";

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aceito: "Aceito",
  convertido: "Convertido em pedido",
  recusado: "Recusado",
};

export type QuoteItemInput = {
  product_id?: string | null;
  name: string;
  unit_price: number;
  qty: number;
};

export function usableQuoteItems(items: QuoteItemInput[]) {
  return items
    .filter((item) => item.name.trim() && item.qty > 0)
    .map((item) => ({
      product_id: item.product_id?.trim() || null,
      name: item.name.trim(),
      unit_price: Math.max(0, roundMoney(item.unit_price)),
      qty: Math.max(1, Math.round(item.qty)),
    }));
}

export function quoteTotals(
  items: Array<{ unit_price: number; qty: number }>,
  shipping: number,
  discount: number,
) {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + Math.max(0, item.unit_price) * Math.max(0, item.qty), 0),
  );
  const total = Math.max(
    0,
    roundMoney(subtotal - Math.max(0, discount) + Math.max(0, shipping)),
  );
  return { subtotal, total };
}

export type QuoteStockGap = { name: string; qty: number; stock: number; missing: number };

export function quoteStockGaps(
  items: Array<{ product_id?: string | null; name: string; qty: number }>,
  products: Array<{ id: string; stock: number }>,
): QuoteStockGap[] {
  return items.flatMap((item) => {
    if (!item.product_id) return [];
    const stock = products.find((product) => product.id === item.product_id)?.stock ?? 0;
    if (item.qty <= stock) return [];
    return [{ name: item.name, qty: item.qty, stock, missing: item.qty - stock }];
  });
}

export function convertQuoteError(raw: string) {
  if (raw.includes("dados incompletos")) {
    return "Falta e-mail, WhatsApp, CPF/CNPJ ou endereço completo (CEP, rua, número, bairro, cidade e UF) para gerar o pedido.";
  }
  if (raw.includes("só orçamento")) return "Envie o orçamento antes de gerar o pedido.";
  if (raw.includes("sem estoque"))
    return "Estoque insuficiente. Produza o lote e tente de novo, ou gere o pedido como encomenda.";
  if (raw.includes("item sem produto"))
    return "Este orçamento tem item avulso. Atualize o banco (migração de itens avulsos) e gere o pedido de novo.";
  return raw;
}

export function quoteWhatsAppCaption(quote: { company_name: string; contact_name: string }) {
  const who = quote.contact_name.trim() || quote.company_name.trim();
  const company = quote.company_name.trim() || "vocês";
  return `Olá, ${who}! Segue o orçamento da JS Aromas para ${company} em PDF. Qualquer ajuste, responda esta conversa.`;
}

export function quotePdfFilename(companyName: string) {
  const slug =
    companyName
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "cliente";
  return `Orcamento-JS-Aromas-${slug}.pdf`;
}

export function quoteWhatsAppMessage(quote: {
  company_name: string;
  contact_name: string;
  valid_until: string | null;
  shipping_cost: number;
  discount: number;
  total: number;
  note: string | null | undefined;
  items: Array<{ name: string; qty: number; unit_price: number }>;
}) {
  const who = quote.contact_name.trim() || quote.company_name.trim();
  const rows = quote.items
    .map((item) => `• ${item.qty}× ${item.name} — ${formatBRL(item.unit_price * item.qty)}`)
    .join("\n");
  const valid = quote.valid_until
    ? `\nVálido até ${new Date(`${quote.valid_until}T12:00:00`).toLocaleDateString("pt-BR")}.`
    : "";
  const note = quote.note?.trim() ? `\n${quote.note.trim()}` : "";
  return `Olá, ${who}! Segue o orçamento da JS Aromas para ${quote.company_name.trim()}.

${rows}

Frete: ${quote.shipping_cost === 0 ? "a combinar / grátis" : formatBRL(quote.shipping_cost)}
${quote.discount ? `Desconto: ${formatBRL(quote.discount)}\n` : ""}*Total: ${formatBRL(quote.total)}*${valid}${note}

Para aceitar, responda esta conversa.`;
}

export function quoteWhatsAppUrl(phone: string, message: string) {
  const number = toWhatsAppPhone(phone);
  if (!number) return null;
  return `https://web.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(message)}`;
}
