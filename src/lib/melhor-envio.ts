import { createAdminSupabase } from "@/lib/supabase/admin";
import { company as fallbackCompany } from "@/lib/site";
import {
  FREE_SHIPPING_FROM,
  shippingForCarrier,
  SHIPPING_CARRIERS,
  type CarrierQuote,
  type ShippingOptionId,
} from "@/lib/shipping";
import { digitsOnly } from "@/lib/brazil";

export type MeMode = "sandbox" | "prod";

export type MeProductInput = {
  id: string;
  qty: number;
  price: number;
  category?: string;
};

type MeCalculateItem = {
  id: number | string;
  name?: string;
  company?: { name?: string };
  price?: string | number;
  custom_price?: string | number;
  delivery_time?: number;
  custom_delivery_time?: number;
  error?: string;
  currency?: string;
};

const USER_AGENT = "JS Aromas (contato@jsaromas.com.br)";

/** Dimensões padrão por categoria (cm / kg) — velas artesanais tipicamente cabem nisso. */
export function defaultPackageForCategory(category?: string) {
  switch (category) {
    case "difusores":
      return { width: 8, height: 20, length: 8, weight: 0.4 };
    case "home-spray":
      return { width: 6, height: 20, length: 6, weight: 0.35 };
    case "kits":
      return { width: 20, height: 12, length: 15, weight: 1.2 };
    default:
      return { width: 10, height: 12, length: 10, weight: 0.5 };
  }
}

async function loadMeSecrets() {
  const admin = createAdminSupabase();
  if (!admin) return new Map<string, string>();
  const { data } = await admin.from("payment_secrets").select("key, value");
  return new Map((data ?? []).map((row) => [row.key as string, String(row.value ?? "")]));
}

export async function meMode(): Promise<MeMode> {
  const secrets = await loadMeSecrets();
  return secrets.get("me_mode") === "sandbox" ? "sandbox" : "prod";
}

export async function meAccessToken(forcedMode?: MeMode) {
  const secrets = await loadMeSecrets();
  const mode = forcedMode ?? (secrets.get("me_mode") === "sandbox" ? "sandbox" : "prod");
  const key = mode === "sandbox" ? "me_access_token_sandbox" : "me_access_token_prod";
  const fromDb = secrets.get(key)?.trim();
  if (fromDb) return fromDb;
  // Se pediu produção e só tem sandbox (ou o contrário), não misturar hosts.
  return typeof process === "undefined" ? undefined : process.env["MELHOR_ENVIO_TOKEN"];
}

export async function melhorEnvioConfigured() {
  return Boolean(await meAccessToken());
}

function meBaseUrl(mode: MeMode) {
  // Docs oficiais usam www na produção.
  return mode === "sandbox"
    ? "https://sandbox.melhorenvio.com.br"
    : "https://www.melhorenvio.com.br";
}

function money(value: string | number | undefined) {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function mapMeQuotes(
  rows: MeCalculateItem[],
  subtotal: number,
  freeFrom = FREE_SHIPPING_FROM,
): CarrierQuote[] {
  const free = subtotal >= freeFrom;
  return rows
    .filter((row) => !row.error)
    .map((row) => {
      const days = Number(row.custom_delivery_time ?? row.delivery_time ?? 0);
      const cost = free ? 0 : money(row.custom_price ?? row.price);
      const companyName = row.company?.name?.trim() || "";
      const serviceName = row.name?.trim() || "Frete";
      const name = companyName ? `${companyName} · ${serviceName}` : serviceName;
      return {
        id: `me-${row.id}` as ShippingOptionId,
        name,
        cost,
        free,
        daysMin: Math.max(1, days),
        daysMax: Math.max(1, days),
      };
    })
    .filter((row) => row.cost > 0 || row.free)
    .sort((a, b) => a.cost - b.cost);
}

export async function calculateMelhorEnvio(input: {
  fromCep: string;
  toCep: string;
  products: MeProductInput[];
  subtotal: number;
  freeFrom?: number;
}): Promise<CarrierQuote[] | null> {
  const result = await calculateMelhorEnvioDetailed(input);
  return result.ok ? result.quotes : null;
}

export async function calculateMelhorEnvioDetailed(input: {
  fromCep: string;
  toCep: string;
  products: MeProductInput[];
  subtotal: number;
  freeFrom?: number;
  mode?: MeMode;
}): Promise<
  | { ok: true; quotes: CarrierQuote[]; mode: MeMode; rawCount: number }
  | { ok: false; mode: MeMode; tokenSet: boolean; status?: number; error: string }
> {
  const mode = input.mode ?? (await meMode());
  const token = await meAccessToken(mode);
  if (!token) {
    return {
      ok: false,
      mode,
      tokenSet: false,
      error:
        mode === "prod"
          ? "Token de produção não encontrado. Cole em Access Token produção e salve."
          : "Token de sandbox não encontrado. Para o token de Permissões de Acesso, use Produção.",
    };
  }
  const from = digitsOnly(input.fromCep);
  const to = digitsOnly(input.toCep);
  if (from.length !== 8 || to.length !== 8 || !input.products.length) {
    return { ok: false, mode, tokenSet: true, error: "CEP ou produtos inválidos para cotação." };
  }

  const body = {
    from: { postal_code: from },
    to: { postal_code: to },
    products: input.products.map((item) => {
      const pack = defaultPackageForCategory(item.category);
      return {
        id: item.id,
        width: pack.width,
        height: pack.height,
        length: pack.length,
        weight: pack.weight,
        insurance_value: Math.round(item.price * 100) / 100,
        quantity: Math.max(1, Math.round(item.qty)),
      };
    }),
    options: { receipt: false, own_hand: false },
  };

  const response = await fetch(`${meBaseUrl(mode)}/api/v2/me/shipment/calculate`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error("Melhor Envio calculate error", mode, response.status, text);
    const secrets = await loadMeSecrets();
    const otherKey = mode === "sandbox" ? "me_access_token_prod" : "me_access_token_sandbox";
    const hasOther = Boolean(secrets.get(otherKey)?.trim());
    let hint = text.slice(0, 200) || `HTTP ${response.status}`;
    if (response.status === 401 && mode === "sandbox") {
      hint =
        "Token rejeitado no sandbox. O token de Integrações → Permissões de Acesso é de produção: mude para Produção, cole no campo de produção, salve e teste de novo.";
      if (hasOther) hint += " Já existe token de produção salvo.";
    } else if (response.status === 401) {
      hint =
        "Token rejeitado na produção. Gere de novo em Integrações → Permissões de Acesso, cole no campo Produção (deixe Sandbox em branco se não usar) e salve.";
    }
    return {
      ok: false,
      mode,
      tokenSet: true,
      status: response.status,
      error: hint,
    };
  }
  let data: MeCalculateItem[];
  try {
    data = JSON.parse(text) as MeCalculateItem[];
  } catch {
    return { ok: false, mode, tokenSet: true, error: "Resposta inválida da API Melhor Envio." };
  }
  if (!Array.isArray(data)) {
    return { ok: false, mode, tokenSet: true, error: "Resposta da API não é uma lista de cotações." };
  }
  const quotes = mapMeQuotes(data, input.subtotal, input.freeFrom ?? FREE_SHIPPING_FROM);
  if (!quotes.length) {
    const firstError = data.find((row) => row.error)?.error;
    return {
      ok: false,
      mode,
      tokenSet: true,
      error: firstError
        ? `API respondeu sem opções válidas: ${firstError}`
        : "API respondeu sem opções de frete válidas.",
    };
  }
  return { ok: true, quotes, mode, rawCount: data.length };
}

export async function resolveOriginCep() {
  const admin = createAdminSupabase();
  if (!admin) return fallbackCompany.originCep;
  const { data } = await admin.from("site_settings").select("value").eq("key", "company").maybeSingle();
  const company = (data?.value ?? {}) as { originCep?: string };
  return digitsOnly(company.originCep || fallbackCompany.originCep) || fallbackCompany.originCep;
}

/** Cotação para o checkout: Melhor Envio se configurado, senão tabela local. */
export async function quoteCheckoutShipping(input: {
  toCep: string;
  products: MeProductInput[];
  subtotal: number;
  freeFrom?: number;
}) {
  const freeFrom = input.freeFrom ?? FREE_SHIPPING_FROM;
  const fromCep = await resolveOriginCep();
  const live = await calculateMelhorEnvio({
    fromCep,
    toCep: input.toCep,
    products: input.products,
    subtotal: input.subtotal,
    freeFrom,
  });
  if (live?.length) {
    return { source: "melhor_envio" as const, quotes: live };
  }
  // CEP ainda não completo → sem opções; UF vem do ViaCEP no cliente.
  return {
    source: "table" as const,
    quotes: [] as CarrierQuote[],
  };
}

export function tableQuotesForState(
  state: string,
  subtotal: number,
  freeFrom = FREE_SHIPPING_FROM,
): CarrierQuote[] {
  if (state.trim().length !== 2) return [];
  return SHIPPING_CARRIERS.map((item) => shippingForCarrier(item.id, state, subtotal, freeFrom));
}

export function parseMeServiceId(carrier: string | null | undefined) {
  if (!carrier) return null;
  const match = /^me-(\d+)$/.exec(carrier.trim());
  return match?.[1] ?? null;
}
