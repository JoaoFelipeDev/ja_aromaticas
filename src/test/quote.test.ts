import { describe, expect, it } from "vitest";
import { quoteTotals } from "@/lib/admin/quote";
import { formatCnpj, formatCpfCnpj } from "@/lib/brazil";

describe("orçamento", () => {
  it("soma itens, desconta e soma o frete", () => {
    expect(quoteTotals([{ unit_price: 80, qty: 2 }, { unit_price: 40, qty: 1 }], 24, 10)).toEqual({
      subtotal: 200,
      total: 214,
    });
  });

  it("não deixa o total negativo", () => {
    expect(quoteTotals([{ unit_price: 50, qty: 1 }], 0, 80).total).toBe(0);
  });
});

describe("documento", () => {
  it("formata CNPJ e escolhe CPF até 11 dígitos", () => {
    expect(formatCnpj("12345678000199")).toBe("12.345.678/0001-99");
    expect(formatCpfCnpj("52998224725")).toBe("529.982.247-25");
  });
});
