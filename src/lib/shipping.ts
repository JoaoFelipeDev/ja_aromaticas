export const FREE_SHIPPING_FROM = 299;

export const ORIGIN = { cep: "95190000", city: "São Marcos", state: "RS" } as const;

export type CarrierId = "pac" | "sedex" | "jadlog" | "buslog";

/** Id da tabela local ou `me-{serviceId}` quando a cotação vem do Melhor Envio. */
export type ShippingOptionId = CarrierId | `me-${string}` | string;

export const SHIPPING_CARRIERS: Array<{ id: CarrierId; name: string; hint: string }> = [
  { id: "pac", name: "Correios PAC", hint: "Econômico. Postagem na agência." },
  { id: "sedex", name: "Correios SEDEX", hint: "Mais rápido. Mesma agência dos Correios." },
  { id: "jadlog", name: "Jadlog .Package", hint: "Postagem em Caxias do Sul ou ponto Pegaki." },
  { id: "buslog", name: "Buslog", hint: "Rede de ônibus. Boa cobertura no Sul." },
];

export type CarrierQuote = ShippingQuote & { id: ShippingOptionId; name: string; hint?: string };

const SOUTH = new Set(["RS", "SC", "PR"]);

export type ShippingQuote = {
  cost: number;
  free: boolean;
  daysMin: number;
  daysMax: number;
};

type Rate = { cost: number; daysMin: number; daysMax: number };

const RATES: Record<string, Rate> = {
  SP: { cost: 19, daysMin: 3, daysMax: 7 },
  RJ: { cost: 19, daysMin: 3, daysMax: 8 },
  MG: { cost: 22, daysMin: 4, daysMax: 9 },
  ES: { cost: 22, daysMin: 4, daysMax: 9 },
  PR: { cost: 24, daysMin: 4, daysMax: 9 },
  SC: { cost: 24, daysMin: 4, daysMax: 9 },
  RS: { cost: 24, daysMin: 5, daysMax: 10 },
  DF: { cost: 29, daysMin: 5, daysMax: 10 },
  GO: { cost: 29, daysMin: 5, daysMax: 11 },
  MS: { cost: 29, daysMin: 5, daysMax: 11 },
  MT: { cost: 32, daysMin: 6, daysMax: 12 },
  BA: { cost: 34, daysMin: 6, daysMax: 12 },
  SE: { cost: 34, daysMin: 6, daysMax: 12 },
  AL: { cost: 34, daysMin: 6, daysMax: 12 },
  PE: { cost: 34, daysMin: 6, daysMax: 12 },
  PB: { cost: 34, daysMin: 7, daysMax: 13 },
  RN: { cost: 34, daysMin: 7, daysMax: 13 },
  CE: { cost: 34, daysMin: 7, daysMax: 13 },
  PI: { cost: 36, daysMin: 7, daysMax: 14 },
  MA: { cost: 36, daysMin: 7, daysMax: 14 },
  TO: { cost: 39, daysMin: 8, daysMax: 15 },
  PA: { cost: 39, daysMin: 8, daysMax: 16 },
  AP: { cost: 42, daysMin: 9, daysMax: 18 },
  AM: { cost: 42, daysMin: 9, daysMax: 18 },
  RR: { cost: 42, daysMin: 9, daysMax: 18 },
  AC: { cost: 42, daysMin: 9, daysMax: 18 },
  RO: { cost: 39, daysMin: 8, daysMax: 16 },
};

const FALLBACK: Rate = { cost: 39, daysMin: 8, daysMax: 15 };

export const BRAZIL_STATES = Object.keys(RATES) as string[];

export function shippingFor(state: string, subtotal: number, freeFrom = FREE_SHIPPING_FROM): ShippingQuote {
  const rate = RATES[state.trim().toUpperCase()] ?? FALLBACK;
  if (subtotal >= freeFrom) {
    return { cost: 0, free: true, daysMin: rate.daysMin, daysMax: rate.daysMax };
  }
  return { ...rate, free: false };
}

export function orderTotal(subtotal: number, shippingCost: number) {
  return subtotal + shippingCost;
}

export function isCarrierId(value: string): value is CarrierId {
  return SHIPPING_CARRIERS.some((carrier) => carrier.id === value);
}

export function shippingForCarrier(
  id: CarrierId,
  state: string,
  subtotal: number,
  freeFrom = FREE_SHIPPING_FROM,
): CarrierQuote {
  const base = shippingFor(state, subtotal, freeFrom);
  const carrier = SHIPPING_CARRIERS.find((item) => item.id === id) ?? SHIPPING_CARRIERS[0]!;
  const uf = state.trim().toUpperCase();
  let cost = base.cost;
  let daysMin = base.daysMin;
  let daysMax = base.daysMax;
  if (!base.free) {
    if (id === "sedex") cost = Math.max(base.cost + 10, Math.round(base.cost * 1.75));
    if (id === "jadlog") cost = Math.max(12, Math.round(base.cost * 0.95));
    if (id === "buslog") cost = Math.round(base.cost * (SOUTH.has(uf) ? 1.05 : 1.2));
  }
  if (id === "sedex") {
    daysMin = Math.max(1, base.daysMin - 2);
    daysMax = Math.max(daysMin + 1, base.daysMax - 3);
  }
  if (id === "jadlog") {
    daysMax = base.daysMax + 1;
  }
  if (id === "buslog") {
    const extra = SOUTH.has(uf) ? 1 : 3;
    daysMin = base.daysMin + extra;
    daysMax = base.daysMax + extra;
  }
  return { id, name: carrier.name, cost, free: base.free, daysMin, daysMax };
}
