import { createServerFn } from "@tanstack/react-start";
import { digitsOnly, isValidCpf, isValidEmail } from "@/lib/brazil";
import { createCheckoutPreference, paymentToOrderStatus, type MpPayment } from "@/lib/mercadopago";
import { sendOrderReceived, sendOrderShipped, sendPaymentConfirmed } from "@/lib/email";
import { loadFreeShippingFrom, resolveOrderShipping } from "@/lib/shipping-server";
import { createAdminSupabase } from "@/lib/supabase/admin";

type PlaceInput = {
  customer_name: string;
  email: string;
  cpf: string;
  phone: string;
  address_line: string;
  address_number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  zip: string;
  items: { product_id: string; qty: number }[];
  coupon?: string;
  /** Id da opção: pac/sedex/... ou me-{id} do Melhor Envio. */
  shipping_carrier?: string;
};

function requireCheckout(data: PlaceInput) {
  const email = data.email.trim().toLowerCase();
  const cpf = digitsOnly(data.cpf);
  const zip = digitsOnly(data.zip);
  const phone = digitsOnly(data.phone);
  if (!data.customer_name.trim() || !isValidEmail(email) || !isValidCpf(cpf) || phone.length < 10) {
    throw new Error("dados incompletos");
  }
  if (!data.address_line.trim() || !data.address_number.trim() || !data.neighborhood.trim() || !data.city.trim() || data.state.trim().length !== 2 || zip.length !== 8) {
    throw new Error("dados incompletos");
  }
  if (!data.items.length) throw new Error("dados incompletos");
  return { ...data, email, cpf, zip, phone };
}

export const placeOrder = createServerFn({ method: "POST" })
  .validator((input: PlaceInput) => input)
  .handler(async ({ data }) => {
    const payload = requireCheckout(data);
    const { createServerSupabase } = await import("@/lib/supabase/server");
    const supabase = createServerSupabase();
    const { data: auth } = await supabase.auth.getUser();
    const admin = createAdminSupabase();

    const rpcArgs = {
      p_customer_name: payload.customer_name,
      p_cpf: payload.cpf,
      p_phone: payload.phone,
      p_address_line: payload.address_line,
      p_address_number: payload.address_number,
      p_complement: payload.complement,
      p_neighborhood: payload.neighborhood,
      p_city: payload.city,
      p_state: payload.state,
      p_zip: payload.zip,
      p_items: payload.items,
      ...(payload.coupon?.trim() ? { p_coupon: payload.coupon.trim() } : {}),
    };

    let orderId: string | null = null;
    if (auth.user) {
      const { data: id, error } = await supabase.rpc("create_order", rpcArgs);
      if (error || typeof id !== "string") throw new Error(error?.message ?? "Não foi possível registrar o pedido.");
      orderId = id;
    } else {
      if (!admin) throw new Error("Checkout rápido indisponível neste ambiente.");
      const { data: id, error } = await admin.rpc("create_guest_order", {
        ...rpcArgs,
        p_email: payload.email,
      });
      if (error || typeof id !== "string") throw new Error(error?.message ?? "Não foi possível registrar o pedido.");
      orderId = id;
    }

    const reader = admin ?? supabase;
    const { data: created } = await reader
      .from("orders")
      .select("id, customer_name, email, subtotal, shipping_cost, total, discount, freight_free, status, access_token, order_items(name, qty, unit_price, product_id)")
      .eq("id", orderId)
      .single();

    const freeFrom = await loadFreeShippingFrom();
    const productRows = await (admin ?? supabase)
      .from("products")
      .select("id, price, category")
      .in(
        "id",
        payload.items.map((item) => item.product_id),
      );
    const productMap = new Map(
      ((productRows.data ?? []) as { id: string; price: number; category: string }[]).map((row) => [
        row.id,
        row,
      ]),
    );
    const quote = await resolveOrderShipping({
      zip: payload.zip,
      state: payload.state,
      subtotal: Number(created?.subtotal ?? 0),
      freeFrom,
      freightFree: Boolean(created?.freight_free),
      shippingOptionId: payload.shipping_carrier ?? "pac",
      products: payload.items.map((item) => {
        const product = productMap.get(item.product_id);
        return {
          id: item.product_id,
          qty: item.qty,
          price: product?.price ?? 0,
          ...(product?.category ? { category: product.category } : {}),
        };
      }),
    });
    const shippingCost = quote.free ? 0 : quote.cost;
    const total = Math.max(0, Number(created?.subtotal ?? 0) - Number(created?.discount ?? 0) + shippingCost);
    if (admin) {
      await admin.from("orders").update({
        shipping_carrier: quote.name,
        shipping_cost: shippingCost,
        total,
      }).eq("id", orderId);
    }

    const { data: order } = await reader
      .from("orders")
      .select("id, customer_name, email, subtotal, shipping_cost, total, discount, status, access_token, order_items(name, qty, unit_price)")
      .eq("id", orderId)
      .single();

    const items = ((order?.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? []).map((item) => ({
      title: item.name,
      quantity: item.qty,
      unit_price: item.unit_price,
    }));
    let remainingDiscount = Number(order?.discount ?? 0);
    for (const item of items) {
      if (remainingDiscount <= 0) break;
      const maxCut = Math.max(0, item.unit_price - 1);
      const perUnit = Math.min(maxCut, Math.floor(remainingDiscount / item.quantity));
      item.unit_price -= perUnit;
      remainingDiscount -= perUnit * item.quantity;
    }
    if ((order?.shipping_cost ?? 0) > 0) {
      items.push({ title: "Frete", quantity: 1, unit_price: order?.shipping_cost ?? 0 });
    }

    const accessToken = (order?.access_token as string | null) ?? null;
    const payerEmail = auth.user?.email ?? payload.email;
    const preference = await createCheckoutPreference({
      orderId,
      items,
      payerEmail,
      payerCpf: payload.cpf,
      ...(accessToken ? { accessToken } : {}),
    });

    if (admin && preference?.checkoutUrl) {
      await admin.from("orders").update({ payment_url: preference.checkoutUrl }).eq("id", orderId);
    }

    void sendOrderReceived({
      id: orderId,
      customer_name: order?.customer_name ?? payload.customer_name,
      email: (order?.email as string | null) ?? payerEmail,
      status: order?.status ?? "aguardando_pagamento",
      subtotal: order?.subtotal ?? 0,
      shipping_cost: order?.shipping_cost ?? 0,
      total: order?.total ?? 0,
      access_token: accessToken,
      items: (order?.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? [],
    });

    return { id: orderId, token: accessToken, paymentUrl: preference?.checkoutUrl ?? null };
  });

async function orderEmail(admin: NonNullable<ReturnType<typeof createAdminSupabase>>, userId: string | null, fallback: string | null) {
  if (userId) {
    const { data: user } = await admin.auth.admin.getUserById(userId);
    if (user.user?.email) return user.user.email;
  }
  return fallback;
}

export async function applyMercadoPagoPayment(payment: MpPayment) {
  const orderId = payment.external_reference;
  if (!orderId) return;
  const admin = createAdminSupabase();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY ausente");

  const { data: current } = await admin
    .from("orders")
    .select("id, status, customer_name, email, subtotal, shipping_cost, total, tracking_code, user_id, access_token, order_items(name, qty, unit_price)")
    .eq("id", orderId)
    .maybeSingle();
  if (!current) return;

  const nextStatus = paymentToOrderStatus(payment.status);
  const pix = payment.point_of_interaction?.transaction_data;
  const patch: Record<string, string | null> = {
    payment_id: String(payment.id),
    payment_method: payment.payment_method_id ?? payment.payment_type_id ?? null,
    pix_copy: pix?.qr_code ?? null,
    pix_qr: pix?.qr_code_base64 ?? null,
  };

  if (current.status === "aguardando_pagamento" && nextStatus !== current.status) {
    patch["status"] = nextStatus;
  }

  await admin.from("orders").update(patch).eq("id", orderId);

  if (current.status === "aguardando_pagamento" && nextStatus === "pago") {
    const email = await orderEmail(admin, current.user_id as string | null, current.email as string | null);
    await sendPaymentConfirmed({
      id: orderId,
      customer_name: current.customer_name as string,
      email,
      status: "pago",
      subtotal: current.subtotal as number,
      shipping_cost: current.shipping_cost as number,
      total: current.total as number,
      access_token: current.access_token as string | null,
      items: (current.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? [],
    });
  }
}

export async function notifyOrderUpdated(orderId: string, previousStatus: string | null) {
  const admin = createAdminSupabase();
  if (!admin) return;
  const { data: order } = await admin
    .from("orders")
    .select("id, status, customer_name, email, subtotal, shipping_cost, total, tracking_code, user_id, access_token, order_items(name, qty, unit_price)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return;
  if (order.status === "enviado" && previousStatus !== "enviado") {
    const email = await orderEmail(admin, order.user_id as string | null, order.email as string | null);
    await sendOrderShipped({
      id: orderId,
      customer_name: order.customer_name as string,
      email,
      status: order.status as string,
      subtotal: order.subtotal as number,
      shipping_cost: order.shipping_cost as number,
      total: order.total as number,
      tracking_code: order.tracking_code as string | null,
      access_token: order.access_token as string | null,
      items: (order.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? [],
    });
  }
}
