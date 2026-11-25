import { roundMoney } from "@/lib/admin/money";

export type ComposerLine = {
  supply_id: string;
  quantity_used: number;
};

export type ComposerSupply = {
  id: string;
  name: string;
  unit_type: string;
  unit_cost: number;
};

export function composerLineCost(line: ComposerLine, supplies: ComposerSupply[]) {
  const supply = supplies.find((item) => item.id === line.supply_id);
  if (!supply) return 0;
  return roundMoney(Math.max(0, line.quantity_used) * supply.unit_cost);
}

export function composerTotalCost(lines: ComposerLine[], supplies: ComposerSupply[]) {
  return roundMoney(lines.reduce((sum, line) => sum + composerLineCost(line, supplies), 0));
}

export function composerPrice(cost: number, marginPercent: number) {
  const margin = Math.max(0, marginPercent);
  return Math.max(0, roundMoney(cost * (1 + margin / 100)));
}
