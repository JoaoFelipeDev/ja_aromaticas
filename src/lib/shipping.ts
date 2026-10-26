export const FREE_SHIPPING_FROM = 299;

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
