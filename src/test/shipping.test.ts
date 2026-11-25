import { describe, expect, it } from "vitest";
import { formatCep, formatCpf, isValidCpf, isValidEmail } from "@/lib/brazil";
import { matchesProduct } from "@/lib/search";
import type { Product } from "@/data/mock";
import { FREE_SHIPPING_FROM, orderTotal, shippingFor, shippingForCarrier } from "@/lib/shipping";
import { paymentToOrderStatus, verifyMercadoPagoSignature } from "@/lib/mercadopago";

describe("frete", () => {
  it("é grátis a partir de R$ 299", () => {
    const quote = shippingFor("SP", FREE_SHIPPING_FROM);
    expect(quote.free).toBe(true);
    expect(quote.cost).toBe(0);
    expect(orderTotal(299, quote.cost)).toBe(299);
  });

  it("cobra a tabela de São Paulo abaixo do piso", () => {
    const quote = shippingFor("sp", 129);
    expect(quote.free).toBe(false);
    expect(quote.cost).toBe(19);
    expect(orderTotal(129, quote.cost)).toBe(148);
  });

  it("usa a tarifa padrão para UF desconhecida", () => {
    expect(shippingFor("XX", 100).cost).toBe(39);
  });

  it("cotiza PAC, SEDEX, Jadlog e Buslog a partir de São Marcos", () => {
    const pac = shippingForCarrier("pac", "RS", 129);
    const sedex = shippingForCarrier("sedex", "RS", 129);
    const jadlog = shippingForCarrier("jadlog", "RS", 129);
    expect(pac.name).toBe("Correios PAC");
    expect(pac.cost).toBe(24);
    expect(sedex.cost).toBeGreaterThan(pac.cost);
    expect(sedex.daysMax).toBeLessThan(pac.daysMax);
    expect(jadlog.cost).toBeLessThanOrEqual(pac.cost);
    expect(shippingForCarrier("pac", "RS", FREE_SHIPPING_FROM).free).toBe(true);
  });
});

describe("documentos", () => {
  it("valida CPF e formata CEP", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
    expect(formatCep("01310100")).toBe("01310-100");
    expect(isValidEmail("ana@jsaromas.com.br")).toBe(true);
    expect(isValidEmail("ana")).toBe(false);
  });
});

describe("busca", () => {
  const sample: Product = {
    id: "ambar",
    name: "Vela Âmbar & Baunilha",
    note: "Âmbar quente, baunilha, fava tonka",
    price: 129,
    rating: 5,
    image: "",
    hoverImage: "",
    stock: 20,
    category: "velas",
    scent: "gourmand",
    description: "Uma vela gourmand",
  };

  it("ignora acento e encontra pelo slug", () => {
    expect(matchesProduct(sample, "ambar")).toBe(true);
    expect(matchesProduct(sample, "ÂMBAR")).toBe(true);
    expect(matchesProduct(sample, "baunilha")).toBe(true);
    expect(matchesProduct(sample, "rosa")).toBe(false);
  });
});

describe("assinatura Mercado Pago", () => {
  it("aceita HMAC válido e recusa inválido", async () => {
    const secret = "test-secret";
    const dataId = "abc123";
    const requestId = "req-1";
    const ts = "1704908010";
    const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
    const v1 = [...new Uint8Array(signed)].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(await verifyMercadoPagoSignature({
      xSignature: `ts=${ts},v1=${v1}`,
      xRequestId: requestId,
      dataId,
      secret,
    })).toBe(true);
    expect(await verifyMercadoPagoSignature({
      xSignature: `ts=${ts},v1=${"0".repeat(64)}`,
      xRequestId: requestId,
      dataId,
      secret,
    })).toBe(false);
  });

  it("traduz status do pagamento para o pedido", () => {
    expect(paymentToOrderStatus("approved")).toBe("pago");
    expect(paymentToOrderStatus("rejected")).toBe("cancelado");
    expect(paymentToOrderStatus("expired")).toBe("cancelado");
    expect(paymentToOrderStatus("cancelled")).toBe("cancelado");
    expect(paymentToOrderStatus("refunded")).toBe("cancelado");
    expect(paymentToOrderStatus("charged_back")).toBe("cancelado");
    expect(paymentToOrderStatus("pending")).toBe("aguardando_pagamento");
    expect(paymentToOrderStatus("in_process")).toBe("aguardando_pagamento");
    expect(paymentToOrderStatus("in_mediation")).toBe("aguardando_pagamento");
  });
});
