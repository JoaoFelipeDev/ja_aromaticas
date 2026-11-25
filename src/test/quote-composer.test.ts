import { describe, expect, it } from "vitest";
import { composerLineCost, composerPrice, composerTotalCost } from "@/lib/admin/quote-composer";

const supplies = [
  { id: "cera", name: "Cera de soja", unit_type: "G", unit_cost: 0.05 },
  { id: "essencia", name: "Essência de baunilha", unit_type: "G", unit_cost: 0.3 },
  { id: "vidro", name: "Vidro 200ml", unit_type: "UN", unit_cost: 8 },
];

describe("montar orçamento com insumos", () => {
  it("soma o custo de cada linha pela quantidade usada", () => {
    expect(composerLineCost({ supply_id: "cera", quantity_used: 300 }, supplies)).toBe(15);
    expect(composerLineCost({ supply_id: "inexistente", quantity_used: 10 }, supplies)).toBe(0);
    expect(
      composerTotalCost(
        [
          { supply_id: "cera", quantity_used: 300 },
          { supply_id: "essencia", quantity_used: 20 },
          { supply_id: "vidro", quantity_used: 1 },
        ],
        supplies,
      ),
    ).toBe(29);
  });

  it("aplica a margem de lucro sobre o custo, arredondando só até o centavo", () => {
    expect(composerPrice(29, 40)).toBe(40.6);
    expect(composerPrice(12.35, 40)).toBe(17.29);
    expect(composerPrice(100, 0)).toBe(100);
    expect(composerPrice(100, -10)).toBe(100);
    expect(composerPrice(-5, 40)).toBe(0);
  });
});
