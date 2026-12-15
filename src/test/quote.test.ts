import { describe, expect, it } from "vitest";
import {
  convertQuoteError,
  quotePdfFilename,
  quoteStockGaps,
  quoteTotals,
  quoteWhatsAppCaption,
  quoteWhatsAppMessage,
  quoteWhatsAppUrl,
  usableQuoteItems,
} from "@/lib/admin/quote";
import {
  formatCnpj,
  formatCpfCnpj,
  formatWhatsAppDisplay,
  toWhatsAppPhone,
  whatsAppMeUrl,
} from "@/lib/brazil";

describe("orçamento", () => {
  it("soma itens, desconta e soma o frete", () => {
    expect(
      quoteTotals(
        [
          { unit_price: 80, qty: 2 },
          { unit_price: 40, qty: 1 },
        ],
        24,
        10,
      ),
    ).toEqual({
      subtotal: 200,
      total: 214,
    });
  });

  it("não deixa o total negativo", () => {
    expect(quoteTotals([{ unit_price: 50, qty: 1 }], 0, 80).total).toBe(0);
  });

  it("mostra o que falta produzir quando o estoque não cobre", () => {
    expect(
      quoteStockGaps(
        [{ product_id: "ambar", name: "Vela Âmbar", qty: 100 }],
        [{ id: "ambar", stock: 20 }],
      ),
    ).toEqual([{ name: "Vela Âmbar", qty: 100, stock: 20, missing: 80 }]);
  });

  it("aceita item avulso sem produto do catálogo e ignora estoque", () => {
    expect(
      usableQuoteItems([
        { product_id: "", name: "  Velvet natalina  ", unit_price: 45.6, qty: 10 },
        { name: "", unit_price: 10, qty: 1 },
      ]),
    ).toEqual([{ product_id: null, name: "Velvet natalina", unit_price: 45.6, qty: 10 }]);
    expect(
      quoteStockGaps([{ name: "Velvet natalina", qty: 10 }], [{ id: "ambar", stock: 0 }]),
    ).toEqual([]);
    expect(convertQuoteError("item sem produto")).toContain("item avulso");
  });

  it("mantém centavos no preço unitário (30 × 1,79 = 53,70)", () => {
    const items = usableQuoteItems([
      { product_id: "", name: "Item avulso", unit_price: 1.79, qty: 30 },
    ]);
    expect(items[0]?.unit_price).toBe(1.79);
    expect(quoteTotals(items, 0, 0)).toEqual({ subtotal: 53.7, total: 53.7 });
  });
});

describe("documento", () => {
  it("formata CNPJ e escolhe CPF até 11 dígitos", () => {
    expect(formatCnpj("12345678000199")).toBe("12.345.678/0001-99");
    expect(formatCpfCnpj("52998224725")).toBe("529.982.247-25");
  });
});

describe("whatsapp do orçamento", () => {
  it("acrescenta o DDI 55 quando o número tem DDD", () => {
    expect(toWhatsAppPhone("(11) 99999-9999")).toBe("5511999999999");
    expect(toWhatsAppPhone("5511999999999")).toBe("5511999999999");
    expect(toWhatsAppPhone("54996663727")).toBe("5554996663727");
    expect(toWhatsAppPhone("5554996663727")).toBe("5554996663727");
    expect(toWhatsAppPhone("9999")).toBeNull();
    expect(whatsAppMeUrl("54996663727")).toBe("https://wa.me/5554996663727");
    expect(formatWhatsAppDisplay("54996663727")).toBe("(54) 99666-3727");
    expect(formatWhatsAppDisplay("5554996663727")).toBe("(54) 99666-3727");
  });

  it("monta a mensagem curta e o nome do PDF", () => {
    expect(quoteWhatsAppCaption({ company_name: "Elite", contact_name: "João" })).toBe(
      "Olá, João! Segue o orçamento da JS Aromas para Elite em PDF. Qualquer ajuste, responda esta conversa.",
    );
    expect(quotePdfFilename("Elite Automecânica")).toBe(
      "Orcamento-JS-Aromas-Elite-Automecanica.pdf",
    );
  });

  it("monta o texto e a URL do WhatsApp Web", () => {
    const message = quoteWhatsAppMessage({
      company_name: "Ateliê Lua",
      contact_name: "Ana",
      valid_until: "2026-11-15",
      shipping_cost: 24,
      discount: 10,
      total: 214,
      note: "Entrega na sexta.",
      items: [
        { name: "Vela Lavanda", qty: 2, unit_price: 80 },
        { name: "Home spray", qty: 1, unit_price: 40 },
      ],
    });
    expect(message).toContain("Olá, Ana!");
    expect(message).toContain("Ateliê Lua");
    expect(message).toContain("2× Vela Lavanda");
    expect(message).toContain("Válido até");
    expect(message).toContain("Entrega na sexta.");
    const url = quoteWhatsAppUrl("11999999999", message);
    expect(url).toMatch(/^https:\/\/web\.whatsapp\.com\/send\?phone=5511999999999&text=/);
    expect(url).toContain(encodeURIComponent("Olá, Ana!"));
  });
});
