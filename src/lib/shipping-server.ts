import { createServerFn } from "@tanstack/react-start";
import { digitsOnly } from "@/lib/brazil";
import {
  calculateMelhorEnvio,
  parseMeServiceId,
  quoteCheckoutShipping,
  resolveOriginCep,
  tableQuotesForState,
} from "@/lib/melhor-envio";
import { FREE_SHIPPING_FROM, isCarrierId, shippingForCarrier, type CarrierQuote } from "@/lib/shipping";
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
    if (zip.length === 8 && data.products.length) {
      const live = await quoteCheckoutShipping({
        toCep: zip,
        products: data.products,
        subtotal: data.subtotal,
        freeFrom,
      });
      if (live.source === "melhor_envio" && live.quotes.length) {
        return live;
      }
    }
    const state = (data.state ?? "").trim().toUpperCase();
    return {
      source: "table" as const,
      quotes: tableQuotesForState(state, data.subtotal, freeFrom),
    };
  });

/** Recalcula o frete no servidor na hora de gravar o pedido. */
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
  if (input.freightFree || input.subtotal >= freeFrom) {
    const base =
      (input.shippingOptionId && isCarrierId(input.shippingOptionId)
        ? shippingForCarrier(input.shippingOptionId, input.state, input.subtotal, freeFrom)
        : shippingForCarrier("pac", input.state, input.subtotal, freeFrom));
    return { ...base, cost: 0, free: true };
  }

  const meId = parseMeServiceId(input.shippingOptionId ?? "");
  if (meId) {
    const fromCep = await resolveOriginCep();
    const live = await calculateMelhorEnvio({
      fromCep,
      toCep: input.zip,
      products: input.products,
      subtotal: input.subtotal,
      freeFrom,
    });
    const match = live?.find((item) => item.id === `me-${meId}`);
    if (match) return match;
  }

  if (input.shippingOptionId && isCarrierId(input.shippingOptionId)) {
    return shippingForCarrier(input.shippingOptionId, input.state, input.subtotal, freeFrom);
  }

  return shippingForCarrier("pac", input.state, input.subtotal, freeFrom);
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
