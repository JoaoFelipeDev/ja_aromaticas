export type CouponKind = "percentual" | "valor_fixo" | "frete_gratis";

export type CouponQuote = {
  code: string;
  kind: CouponKind;
  discount: number;
  freeShip: boolean;
};

export function quoteCoupon(
  coupon: { code: string; kind: CouponKind; value: number; min_subtotal: number; active: boolean; uses: number; max_uses: number | null; starts_at: string | null; ends_at: string | null },
  subtotal: number,
  now = new Date(),
): CouponQuote {
  const code = coupon.code.trim().toUpperCase();
  if (!coupon.active || !code) throw new Error("cupom inválido");
  if (coupon.starts_at && new Date(coupon.starts_at) > now) throw new Error("cupom inválido");
  if (coupon.ends_at && new Date(coupon.ends_at) < now) throw new Error("cupom expirado");
  if (coupon.max_uses != null && coupon.uses >= coupon.max_uses) throw new Error("cupom esgotado");
  if (subtotal < coupon.min_subtotal) throw new Error("pedido mínimo do cupom não atingido");

  if (coupon.kind === "percentual") {
    return { code, kind: coupon.kind, discount: Math.floor(subtotal * coupon.value / 100), freeShip: false };
  }
  if (coupon.kind === "valor_fixo") {
    return { code, kind: coupon.kind, discount: Math.min(coupon.value, subtotal), freeShip: false };
  }
  return { code, kind: coupon.kind, discount: 0, freeShip: true };
}

export function checkoutTotal(subtotal: number, shipping: number, discount: number) {
  return Math.max(0, subtotal - discount + shipping);
}
