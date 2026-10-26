import { describe, expect, it } from "vitest";
import {
  calculateInventorySummary,
  calculateMarkup,
  calculateProfitMargin,
  calculateRecipeCost,
  convertQuantity,
  getMarginTier,
  round4,
} from "@/lib/admin/finance";
import { checkoutTotal, quoteCoupon } from "@/lib/coupon";

describe("custo e margem", () => {
  it("soma a ficha técnica e arredonda", () => {
    expect(round4(1.23456)).toBe(1.2346);
    expect(convertQuantity(1, "KG", "G")).toBe(1000);
    expect(calculateRecipeCost([
      { quantityUsed: 180, unitCost: 0.04, unitType: "G" },
      { quantityUsed: 15, unitCost: 0.8, unitType: "ML" },
      { quantityUsed: 1, unitCost: 2.5, unitType: "UN" },
    ])).toBe(21.7);
  });

  it("classifica margem nas faixas da adega", () => {
    expect(calculateProfitMargin(100, 50)).toBe(50);
    expect(calculateMarkup(100, 50)).toBe(100);
    expect(getMarginTier(41)).toBe("high");
    expect(getMarginTier(30)).toBe("medium");
    expect(getMarginTier(10)).toBe("low");
  });

  it("resume o capital em estoque", () => {
    const summary = calculateInventorySummary([
      { stock: 10, cost: 20, price: 80 },
      { stock: 5, cost: 4, price: 4 },
    ]);
    expect(summary.invested).toBe(220);
    expect(summary.potential).toBe(820);
  });
});

describe("cupom", () => {
  const base = {
    code: "BEMVINDA",
    kind: "percentual" as const,
    value: 10,
    min_subtotal: 0,
    active: true,
    uses: 0,
    max_uses: 100,
    starts_at: null,
    ends_at: null,
  };

  it("aplica percentual e valor fixo", () => {
    expect(quoteCoupon(base, 200).discount).toBe(20);
    expect(quoteCoupon({ ...base, kind: "valor_fixo", value: 30 }, 200).discount).toBe(30);
    expect(quoteCoupon({ ...base, kind: "frete_gratis", value: 0 }, 200).freeShip).toBe(true);
    expect(checkoutTotal(200, 19, 20)).toBe(199);
  });

  it("rejeita cupom expirado ou abaixo do mínimo", () => {
    expect(() => quoteCoupon({ ...base, ends_at: "2020-01-01T00:00:00.000Z" }, 200)).toThrow("expirado");
    expect(() => quoteCoupon({ ...base, min_subtotal: 300 }, 200)).toThrow("mínimo");
  });
});
