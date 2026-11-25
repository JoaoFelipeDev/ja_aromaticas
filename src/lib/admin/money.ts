/** Arredonda para centavos (2 casas), sem subir para real inteiro. */
export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function parseMoneyField(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[R$\s]/gi, "");
  if (!cleaned || cleaned === "," || cleaned === "." || cleaned === "-") return null;
  const hasComma = cleaned.includes(",");
  const normalized = hasComma
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(cleaned)
      ? cleaned.replace(/\./g, "")
      : cleaned;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return null;
  return roundMoney(value);
}

export function formatMoneyField(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
