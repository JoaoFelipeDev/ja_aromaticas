export type UnitType = "UN" | "ML" | "G" | "KG";
export type MarginTier = "high" | "medium" | "low";

export type RecipeLine = {
  quantityUsed: number;
  unitCost: number;
  unitType: UnitType;
};

export function round4(value: number) {
  return Math.round(value * 10000) / 10000;
}

export function convertQuantity(quantity: number, from: UnitType, to: UnitType) {
  if (from === to) return quantity;
  if (from === "KG" && to === "G") return quantity * 1000;
  if (from === "G" && to === "KG") return quantity / 1000;
  return quantity;
}

export function calculateRecipeCost(lines: RecipeLine[]) {
  return round4(lines.reduce((sum, line) => sum + line.quantityUsed * line.unitCost, 0));
}

export function calculateProfitMargin(price: number, cost: number) {
  if (price <= 0) return 0;
  return ((price - cost) / price) * 100;
}

export function calculateMarkup(price: number, cost: number) {
  if (cost <= 0) return 0;
  return ((price - cost) / cost) * 100;
}

export function getMarginTier(marginPercent: number): MarginTier {
  if (marginPercent > 40) return "high";
  if (marginPercent >= 20) return "medium";
  return "low";
}

export function formatPercent(value: number) {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function calculateInventorySummary(items: { stock: number; cost: number; price: number }[]) {
  const invested = items.reduce((sum, item) => sum + item.stock * item.cost, 0);
  const potential = items.reduce((sum, item) => sum + item.stock * item.price, 0);
  const margin = potential > 0 ? ((potential - invested) / potential) * 100 : 0;
  return { invested, potential, margin };
}
