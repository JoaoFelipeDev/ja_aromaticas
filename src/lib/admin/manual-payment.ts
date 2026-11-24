export const MANUAL_PAYMENT_METHODS = [
  { value: "dinheiro", label: "Dinheiro", account: "caixa" },
  { value: "pix_manual", label: "Pix (direto, fora do Mercado Pago)", account: "caixa" },
  { value: "transferencia", label: "Transferência bancária", account: "banco" },
] as const;

export type ManualPaymentMethod = (typeof MANUAL_PAYMENT_METHODS)[number]["value"];

export function isManualPaymentMethod(value: string): value is ManualPaymentMethod {
  return MANUAL_PAYMENT_METHODS.some((item) => item.value === value);
}

export function manualPaymentLabel(value: string | null | undefined) {
  if (!value) return "—";
  return MANUAL_PAYMENT_METHODS.find((item) => item.value === value)?.label ?? value;
}
