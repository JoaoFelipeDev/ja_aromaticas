import { siteUrl } from "@/lib/site";
import { createAdminSupabase } from "@/lib/supabase/admin";

async function loadPaymentSecrets() {
  const admin = createAdminSupabase();
  if (!admin) return new Map<string, string>();
  const { data } = await admin.from("payment_secrets").select("key, value");
  return new Map((data ?? []).map((row) => [row.key as string, String(row.value ?? "")]));
}

export async function mpAccessToken() {
  const secrets = await loadPaymentSecrets();
  const mode = secrets.get("mp_mode") === "test" ? "test" : "prod";
  const fromDb = (
    mode === "test" ? secrets.get("mp_access_token_test") : secrets.get("mp_access_token_prod")
  )?.trim();
  if (fromDb) return fromDb;
  return typeof process === "undefined" ? undefined : process.env["MP_ACCESS_TOKEN"];
}

export async function mpWebhookSecret() {
  const secrets = await loadPaymentSecrets();
  const fromDb = secrets.get("mp_webhook_secret")?.trim();
  if (fromDb) return fromDb;
  return typeof process === "undefined" ? undefined : process.env["MP_WEBHOOK_SECRET"];
}

export async function mercadoPagoConfigured() {
  return Boolean(await mpAccessToken());
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyMercadoPagoSignature(input: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret?: string;
}) {
  const secret = input.secret ?? (await mpWebhookSecret());
  if (!secret) return false;
  if (!input.xSignature || !input.dataId) return false;
  const parts = Object.fromEntries(
    input.xSignature.split(",").map((part) => {
      const [key, ...rest] = part.split("=");
      return [key?.trim() ?? "", rest.join("=").trim()];
    }),
  );
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;
  const dataId = input.dataId.toLowerCase();
  const manifest = input.xRequestId
    ? `id:${dataId};request-id:${input.xRequestId};ts:${ts};`
    : `id:${dataId};ts:${ts};`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  const digest = [...new Uint8Array(signed)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return timingSafeEqual(digest, v1.toLowerCase());
}

type PreferenceItem = { title: string; quantity: number; unit_price: number };

export async function createCheckoutPreference(input: {
  orderId: string;
  items: PreferenceItem[];
  payerEmail?: string | null;
  payerCpf?: string | null;
  payerCnpj?: string | null;
  accessToken?: string | null;
}) {
  const token = await mpAccessToken();
  if (!token) {
    console.error("Mercado Pago preference error: access token ausente");
    return null;
  }
  const origin = siteUrl();
  const orderPath = input.accessToken
    ? `${origin}/pedido/${input.orderId}?token=${input.accessToken}`
    : `${origin}/pedido/${input.orderId}`;
  // auto_return só com back_urls HTTPS públicas — localhost o MP rejeita.
  const publicOrigin = /^https:\/\//i.test(origin) && !/localhost|127\.0\.0\.1/i.test(origin);
  const payer = input.payerEmail
    ? {
        email: input.payerEmail,
        ...(input.payerCnpj
          ? { identification: { type: "CNPJ", number: input.payerCnpj } }
          : input.payerCpf
            ? { identification: { type: "CPF", number: input.payerCpf } }
            : {}),
      }
    : undefined;
  const response = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      external_reference: input.orderId,
      ...(publicOrigin
        ? {
            auto_return: "approved",
            notification_url: `${origin}/api/mercadopago/webhook`,
            back_urls: {
              success: orderPath,
              pending: orderPath,
              failure: orderPath,
            },
          }
        : {}),
      binary_mode: false,
      statement_descriptor: "JS AROMAS",
      payer,
      items: input.items.map((item) => ({
        title: item.title,
        quantity: item.quantity,
        unit_price: item.unit_price,
        currency_id: "BRL",
      })),
      payment_methods: {
        excluded_payment_types: [{ id: "ticket" }],
        installments: 6,
      },
    }),
  });
  if (!response.ok) {
    console.error(
      "Mercado Pago preference error",
      { origin, publicOrigin },
      await response.text(),
    );
    return null;
  }
  const data = (await response.json()) as {
    id?: string;
    init_point?: string;
    sandbox_init_point?: string;
  };
  const secrets = await loadPaymentSecrets();
  const testMode = secrets.get("mp_mode") === "test";
  const checkoutUrl = testMode
    ? (data.sandbox_init_point ?? data.init_point ?? null)
    : (data.init_point ?? data.sandbox_init_point ?? null);
  return {
    preferenceId: data.id ?? null,
    checkoutUrl,
  };
}

export type MpPayment = {
  id: number;
  status: string;
  status_detail?: string;
  external_reference?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  transaction_amount?: number;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
    };
  };
};

export async function fetchMercadoPagoPayment(id: string) {
  const token = await mpAccessToken();
  if (!token) return null;
  const response = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    console.error("Mercado Pago payment error", await response.text());
    return null;
  }
  return (await response.json()) as MpPayment;
}

export function paymentToOrderStatus(status: string) {
  if (status === "approved") return "pago" as const;
  if (status === "cancelled" || status === "refunded" || status === "charged_back")
    return "cancelado" as const;
  if (status === "rejected" || status === "expired") return "cancelado" as const;
  return "aguardando_pagamento" as const;
}
