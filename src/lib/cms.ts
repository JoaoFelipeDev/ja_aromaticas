import { createServerFn } from "@tanstack/react-start";
import { benefits as fallbackBenefits, testimonials as fallbackTestimonials } from "@/data/mock";
import { pages } from "@/lib/content-pages";
import { parseCampaigns, type CampaignSlide } from "@/lib/campaigns";
import { defaultLinksPage, parseLinksPage, type LinksPageConfig } from "@/lib/links-page";
import { formatWhatsAppDisplay, toWhatsAppPhone } from "@/lib/brazil";
import { company as fallbackCompany } from "@/lib/site";
import { FREE_SHIPPING_FROM } from "@/lib/shipping";
import type { CompanySettings, SiteContent, Testimonial } from "@/lib/admin/types";

export type ContentPageId = keyof typeof pages;

export type StorefrontContent = {
  company: CompanySettings;
  announcement: string;
  freeShippingFrom: number;
  mpFeePercent: number;
  hero: { title: string; subtitle: string };
  campaigns: CampaignSlide[];
  linksPage: LinksPageConfig;
  benefits: Array<{ title: string; text: string; icon: string }>;
  kits: { title: string; description: string; body: string };
  testimonials: Array<{ name: string; city: string; text: string }>;
};

export const fallbackStorefront: StorefrontContent = {
  company: fallbackCompany,
  announcement: "Frete grátis acima de R$ 299 • Parcele em até 6x",
  freeShippingFrom: FREE_SHIPPING_FROM,
  mpFeePercent: 4,
  hero: {
    title: "A arte de perfumar momentos",
    subtitle: "Velas de perfumaria artesanal, envoltas em ouro e afeto.",
  },
  campaigns: [],
  linksPage: { ...defaultLinksPage, seals: [...defaultLinksPage.seals], items: [...defaultLinksPage.items] },
  benefits: [...fallbackBenefits],
  kits: {
    title: "Kits presente",
    description: "Presentes que ficam na memória",
    body: "Caixas rígidas com acabamento dourado, cartão escrito à mão e embalagem perfumada.",
  },
  testimonials: [...fallbackTestimonials],
};

const defaultHero = {
  title: "A arte de perfumar momentos",
  subtitle: "Velas de perfumaria artesanal, envoltas em ouro e afeto.",
};

function asObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asStringList(value: unknown, fallback: readonly string[]) {
  if (Array.isArray(value) && value.every((item) => typeof item === "string"))
    return value as string[];
  return [...fallback];
}

export function resolveContentPage(id: ContentPageId, row: SiteContent | null) {
  const fallback = pages[id];
  return {
    id,
    title: row?.title || fallback.title,
    description: row?.description || fallback.description,
    body: asStringList(row?.body, fallback.body),
  };
}

async function loadSettings() {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const [{ data: settings }, { data: contents }, { data: testimonials }] = await Promise.all([
    supabase.from("site_settings").select("key, value"),
    supabase
      .from("site_content")
      .select("id, title, description, body")
      .in("id", ["benefits", "kits"]),
    supabase.from("testimonials").select("name, city, text").eq("active", true).order("sort_order"),
  ]);

  const map = new Map((settings ?? []).map((row) => [row.key as string, row.value]));
  const companyRaw = asObject(map.get("company"));
  const heroRaw = asObject(map.get("hero"));
  const contentMap = new Map((contents ?? []).map((row) => [row.id as string, row as SiteContent]));
  const benefitsRaw = contentMap.get("benefits")?.body;
  const kitsRaw = contentMap.get("kits");

  const whatsappRaw = asString(companyRaw["whatsapp"], fallbackCompany.whatsapp);
  const whatsapp = toWhatsAppPhone(whatsappRaw) ?? whatsappRaw;
  const company: CompanySettings = {
    name: asString(companyRaw["name"], fallbackCompany.name),
    legalName: asString(companyRaw["legalName"], fallbackCompany.legalName),
    email: asString(companyRaw["email"], fallbackCompany.email),
    whatsapp,
    whatsappDisplay: formatWhatsAppDisplay(whatsapp),
    instagram: asString(companyRaw["instagram"], fallbackCompany.instagram),
    instagramHandle: asString(companyRaw["instagramHandle"], fallbackCompany.instagramHandle),
    address: asString(companyRaw["address"], fallbackCompany.address),
    cnpj: asString(companyRaw["cnpj"], fallbackCompany.cnpj),
    originCep: asString(companyRaw["originCep"], fallbackCompany.originCep),
    originCity: asString(companyRaw["originCity"], fallbackCompany.originCity),
  };

  const benefits = Array.isArray(benefitsRaw)
    ? benefitsRaw.flatMap((item) => {
        const row = asObject(item);
        const title = asString(row["title"]);
        const text = asString(row["text"]);
        const icon = asString(row["icon"], "Sparkles");
        return title && text ? [{ title, text, icon }] : [];
      })
    : [...fallbackBenefits];

  const kitBody = asStringList(kitsRaw?.body, [
    "Caixas rígidas com acabamento dourado, cartão escrito à mão e embalagem perfumada.",
  ]);

  return {
    company,
    announcement: asString(
      map.get("announcement"),
      "Frete grátis acima de R$ 299 • Parcele em até 6x",
    ),
    freeShippingFrom: asNumber(map.get("free_shipping_from"), FREE_SHIPPING_FROM),
    mpFeePercent: asNumber(map.get("mp_fee_percent"), 4),
    hero: {
      title: asString(heroRaw["title"], defaultHero.title),
      subtitle: asString(heroRaw["subtitle"], defaultHero.subtitle),
    },
    campaigns: parseCampaigns(map.get("campaigns")),
    linksPage: parseLinksPage(map.get("links_page")),
    benefits: benefits.length ? benefits : [...fallbackBenefits],
    kits: {
      title: kitsRaw?.title || "Kits presente",
      description: kitsRaw?.description || "Presentes que ficam na memória",
      body: kitBody[0] ?? "",
    },
    testimonials: ((testimonials ?? []) as Pick<Testimonial, "name" | "city" | "text">[]).length
      ? ((testimonials ?? []) as Pick<Testimonial, "name" | "city" | "text">[])
      : [...fallbackTestimonials],
  } satisfies StorefrontContent;
}

export const fetchStorefront = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await loadSettings();
  } catch {
    return fallbackStorefront;
  }
});

/** Só o necessário para /links no SSR — mesma fonte site_settings que o storefront. */
export const fetchLinksPage = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const storefront = await loadSettings();
    return {
      company: storefront.company,
      linksPage: storefront.linksPage,
    };
  } catch {
    return {
      company: fallbackStorefront.company,
      linksPage: fallbackStorefront.linksPage,
    };
  }
});

export const fetchContentPage = createServerFn({ method: "GET" })
  .validator((id: ContentPageId) => id)
  .handler(async ({ data: id }) => {
    try {
      const { createServerSupabase } = await import("@/lib/supabase/server");
      const supabase = createServerSupabase();
      const { data } = await supabase
        .from("site_content")
        .select("id, title, description, body")
        .eq("id", id)
        .maybeSingle();
      return resolveContentPage(id, (data as SiteContent | null) ?? null);
    } catch {
      return resolveContentPage(id, null);
    }
  });
