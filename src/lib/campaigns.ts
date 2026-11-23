export type CampaignSlide = {
  id: string;
  title: string;
  subtitle: string;
  image_path: string;
  href: string;
  active: boolean;
  starts_on: string | null;
  ends_on: string | null;
};

export const CAMPAIGN_LINKS = [
  { href: "/colecao/lancamentos", label: "Lançamentos" },
  { href: "/colecao/velas", label: "Velas" },
  { href: "/colecao/kits", label: "Kits presente" },
  { href: "/colecao/difusores", label: "Difusores" },
  { href: "/colecao/home-spray", label: "Home spray" },
  { href: "/", label: "Página inicial" },
] as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayInSaoPaulo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function emptyCampaign(): CampaignSlide {
  return {
    id: crypto.randomUUID(),
    title: "",
    subtitle: "",
    image_path: "",
    href: "/colecao/lancamentos",
    active: true,
    starts_on: null,
    ends_on: null,
  };
}

export function safeCampaignHref(value: string) {
  const href = value.trim() || "/colecao/lancamentos";
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  return "/colecao/lancamentos";
}

function asDate(value: unknown) {
  return typeof value === "string" && DATE.test(value) ? value : null;
}

export function parseCampaigns(value: unknown): CampaignSlide[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const image_path = typeof row.image_path === "string" ? row.image_path.trim() : "";
    const id = typeof row.id === "string" && row.id.trim() ? row.id.trim() : "";
    if (!id && !title && !image_path) return [];
    const slideId = id || `campanha-${index + 1}`;
    return [
      {
        id: slideId,
        title: title || "Campanha",
        subtitle: typeof row.subtitle === "string" ? row.subtitle.trim() : "",
        image_path,
        href: safeCampaignHref(typeof row.href === "string" ? row.href : ""),
        active: row.active !== false,
        starts_on: asDate(row.starts_on),
        ends_on: asDate(row.ends_on),
      },
    ];
  });
}

export function campaignIsLive(slide: CampaignSlide, today = todayInSaoPaulo()) {
  if (!slide.active || !slide.image_path) return false;
  if (slide.starts_on && today < slide.starts_on) return false;
  if (slide.ends_on && today > slide.ends_on) return false;
  return true;
}

export function liveCampaigns(slides: CampaignSlide[], today = todayInSaoPaulo()) {
  return slides.filter((slide) => campaignIsLive(slide, today));
}
