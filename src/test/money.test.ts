import { describe, expect, it } from "vitest";
import { formatMoneyField, parseMoneyField, roundMoney } from "@/lib/admin/money";

describe("campo de dinheiro", () => {
  it("entende 4 como 4 reais e formata 4,00", () => {
    expect(parseMoneyField("4")).toBe(4);
    expect(formatMoneyField(4)).toBe("4,00");
  });

  it("aceita vírgula, ponto de milhar e prefixo R$", () => {
    expect(parseMoneyField("4,5")).toBe(4.5);
    expect(parseMoneyField("1.234,56")).toBe(1234.56);
    expect(parseMoneyField("R$ 10,00")).toBe(10);
    expect(parseMoneyField("")).toBeNull();
  });

  it("arredonda só até o centavo, sem subir para real inteiro", () => {
    expect(roundMoney(1.79)).toBe(1.79);
    expect(roundMoney(1.794)).toBe(1.79);
    expect(roundMoney(1.795)).toBe(1.8);
  });
});
