export type QuoteStatus = "rascunho" | "enviado" | "aceito" | "convertido" | "recusado";

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aceito: "Aceito",
  convertido: "Convertido em pedido",
  recusado: "Recusado",
};

export type QuoteItemInput = {
  product_id: string;
  name: string;
  unit_price: number;
  qty: number;
};

export function quoteTotals(items: Array<{ unit_price: number; qty: number }>, shipping: number, discount: number) {
  const subtotal = items.reduce((sum, item) => sum + Math.max(0, item.unit_price) * Math.max(0, item.qty), 0);
  const total = Math.max(0, subtotal - Math.max(0, discount) + Math.max(0, shipping));
  return { subtotal, total };
}
