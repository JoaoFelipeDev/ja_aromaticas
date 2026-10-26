import { createServerFn } from "@tanstack/react-start";
import type { CouponQuote } from "@/lib/coupon";

export const previewCoupon = createServerFn({ method: "POST" })
  .validator((input: { code: string; subtotal: number }) => input)
  .handler(async ({ data }) => {
    const { createServerSupabase } = await import("@/lib/supabase/server");
    const supabase = createServerSupabase();
    const { data: result, error } = await supabase.rpc("preview_coupon", {
      p_code: data.code,
      p_subtotal: data.subtotal,
    });
    if (error) throw new Error(error.message);
    const quote = (typeof result === "string" ? JSON.parse(result) : result) as CouponQuote | null;
    if (!quote?.code) throw new Error("cupom inválido");
    return quote;
  });
