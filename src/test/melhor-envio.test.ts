import { describe, expect, it } from "vitest";
import { defaultPackageForCategory, mapMeQuotes, parseMeServiceId } from "@/lib/melhor-envio";

describe("Melhor Envio", () => {
  it("mapeia cotação da API para opções do checkout", () => {
    const quotes = mapMeQuotes(
      [
        {
          id: 1,
          name: "PAC",
          company: { name: "Correios" },
          custom_price: "24.90",
          custom_delivery_time: 7,
        },
        {
          id: 2,
          name: "SEDEX",
          company: { name: "Correios" },
          price: 48.5,
          delivery_time: 3,
          error: "indisponível",
        },
        {
          id: 17,
          name: ".Package",
          company: { name: "Jadlog" },
          custom_price: 22.1,
          custom_delivery_time: 6,
        },
      ],
      129,
      299,
    );
    expect(quotes).toEqual([
      {
        id: "me-17",
        name: "Jadlog · .Package",
        cost: 22.1,
        free: false,
        daysMin: 6,
        daysMax: 6,
      },
      {
        id: "me-1",
        name: "Correios · PAC",
        cost: 24.9,
        free: false,
        daysMin: 7,
        daysMax: 7,
      },
    ]);
  });

  it("zera o frete quando o subtotal atinge o piso", () => {
    const quotes = mapMeQuotes(
      [{ id: 1, name: "PAC", company: { name: "Correios" }, custom_price: 30, custom_delivery_time: 5 }],
      299,
      299,
    );
    expect(quotes[0]?.free).toBe(true);
    expect(quotes[0]?.cost).toBe(0);
  });

  it("escolhe pacote padrão por categoria e lê o id do serviço", () => {
    expect(defaultPackageForCategory("velas").weight).toBe(0.5);
    expect(defaultPackageForCategory("kits").width).toBe(20);
    expect(parseMeServiceId("me-17")).toBe("17");
    expect(parseMeServiceId("pac")).toBeNull();
  });
});
