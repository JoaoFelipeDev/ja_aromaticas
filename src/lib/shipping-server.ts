import { createServerFn } from "@tanstack/react-start";
import { digitsOnly } from "@/lib/brazil";
import {
  calculateMelhorEnvio,
  parseMeServiceId,
  quoteCheckoutShipping,
  resolveOriginCep,
} from "@/lib/melhor-envio";
import { FREE_SHIPPING_FROM, type CarrierQuote } from "@/lib/shipping";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const quoteShipping = createServerFn({ method: "POST" })
  .validator(
    (input: {
      zip: string;
      state?: string;
      subtotal: number;
      freeFrom?: number;
      products: Array<{ id: string; qty: number; price: number; category?: string }>;
    }) => input,
  )
  .handler(async ({ data }) => {
    const zip = digitsOnly(data.zip);
    const freeFrom = data.freeFrom ?? FREE_SHIPPING_FROM;
    if (zip.length !== 8 || !data.products.length) {
      return { source: "melhor_envio" as const, quotes: [] as CarrierQuote[] };
    }
    return quoteCheckoutShipping({
      toCep: zip,
      products: data.products,
      subtotal: data.subtotal,
      freeFrom,
    });
  });

/** Recalcula o frete no servidor na hora de gravar o pedido (só Melhor Envio). */
export async function resolveOrderShipping(input: {
  zip: string;
  state: string;
  subtotal: number;
  freeFrom?: number;
  freightFree?: boolean;
  shippingOptionId?: string | null;
  products: Array<{ id: string; qty: number; price: number; category?: string }>;
}): Promise<CarrierQuote> {
  const freeFrom = input.freeFrom ?? FREE_SHIPPING_FROM;
  const meId = parseMeServiceId(input.shippingOptionId ?? "");
  if (!meId) {
    throw new Error("Escolha uma transportadora do Melhor Envio.");
  }

  const fromCep = await resolveOriginCep();
  const live = await calculateMelhorEnvio({
    fromCep,
    toCep: input.zip,
    products: input.products,
    subtotal: input.subtotal,
    freeFrom,
  });
  const match = live?.find((item) => item.id === `me-${meId}`);
  if (!match) {
    throw new Error("Cotação de frete indisponível. Atualize o CEP e tente de novo.");
  }

  if (input.freightFree || input.subtotal >= freeFrom) {
    return { ...match, cost: 0, free: true };
  }
  return match;
}

export async function loadFreeShippingFrom() {
  const admin = createAdminSupabase();
  if (!admin) return FREE_SHIPPING_FROM;
  const { data } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "free_shipping_from")
    .maybeSingle();
  const value = Number(data?.value);
  return Number.isFinite(value) && value > 0 ? value : FREE_SHIPPING_FROM;
}
