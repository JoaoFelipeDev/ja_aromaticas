/** Configuração da página pública /links — persistida em site_settings.links_page */

import { whatsAppMeUrl } from "@/lib/brazil";

export const LINKS_WHATSAPP = "__whatsapp__";
export const LINKS_INSTAGRAM = "__instagram__";

export type LinksSealIcon = "card" | "truck";
export type LinksItemVariant = "card" | "button";
export type LinksItemIcon = "cart" | "whatsapp" | "flame" | "instagram" | "leaf";

export type LinksPageSeal = {
  id: string;
  text: string;
  visible: boolean;
  icon: LinksSealIcon;
};

export type LinksPageItem = {
  id: string;
  label: string;
  href: string;
  visible: boolean;
  variant: LinksItemVariant;
  icon: LinksItemIcon;
};

export type LinksPageConfig = {
  slogan: string;
  seals: LinksPageSeal[];
  items: LinksPageItem[];
};

export const defaultLinksPage: LinksPageConfig = {
  slogan: "Velas de perfumaria artesanal, envoltas em ouro e afeto.",
  seals: [
    { id: "installments", text: "Parcelamos em até 6x", visible: true, icon: "card" },
    {
      id: "shipping",
      text: "Entregamos para\ntodo o Brasil",
      visible: true,
      icon: "truck",
    },
  ],
  items: [
    {
      id: "store",
      label: "Conheça Nossa Loja",
      href: "/",
      visible: true,
      variant: "card",
      icon: "cart",
    },
    {
      id: "whatsapp",
      label: "Comprar Pelo WhatsApp",
      href: LINKS_WHATSAPP,
      visible: true,
      variant: "button",
      icon: "whatsapp",
    },
    {
      id: "bestsellers",
      label: "Mais Vendidos",
      href: "/",
      visible: true,
      variant: "button",
      icon: "flame",
    },
    {
      id: "instagram",
      label: "Instagram",
      href: LINKS_INSTAGRAM,
      visible: true,
      variant: "button",
      icon: "instagram",
    },
    {
      id: "about",
      label: "Sobre a JS Aromas",
      href: "/sobre",
      visible: true,
      variant: "button",
      icon: "leaf",
    },
  ],
};

const SEAL_ICONS: LinksSealIcon[] = ["card", "truck"];
const ITEM_ICONS: LinksItemIcon[] = ["cart", "whatsapp", "flame", "instagram", "leaf"];
const VARIANTS: LinksItemVariant[] = ["card", "button"];

const MAX_SLOGAN = 160;
const MAX_SEAL = 80;
const MAX_LABEL = 60;
const MAX_HREF = 300;

function asObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

function asSealIcon(value: unknown, fallback: LinksSealIcon): LinksSealIcon {
  return typeof value === "string" && SEAL_ICONS.includes(value as LinksSealIcon)
    ? (value as LinksSealIcon)
    : fallback;
}

function asItemIcon(value: unknown, fallback: LinksItemIcon): LinksItemIcon {
  return typeof value === "string" && ITEM_ICONS.includes(value as LinksItemIcon)
    ? (value as LinksItemIcon)
    : fallback;
}

function asVariant(value: unknown, fallback: LinksItemVariant): LinksItemVariant {
  return typeof value === "string" && VARIANTS.includes(value as LinksItemVariant)
    ? (value as LinksItemVariant)
    : fallback;
}

/** Rota interna (/...) ou http(s) ou sentinelas da loja. */
export function isValidLinksHref(value: string) {
  const href = value.trim();
  if (!href) return false;
  if (href === LINKS_WHATSAPP || href === LINKS_INSTAGRAM) return true;
  if (href.startsWith("/") && !href.startsWith("//") && href.length <= MAX_HREF) return true;
  try {
    const url = new URL(href);
    return (url.protocol === "http:" || url.protocol === "https:") && href.length <= MAX_HREF;
  } catch {
    return false;
  }
}

export function isExternalLinksHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function resolveLinksHref(
  href: string,
  company: { whatsapp: string; instagram: string },
): string {
  const value = href.trim() || "/";
  if (value === LINKS_WHATSAPP) return whatsAppMeUrl(company.whatsapp) ?? "/";
  if (value === LINKS_INSTAGRAM) return company.instagram;
  if (isValidLinksHref(value)) return value;
  return "/";
}

function defaultSealByIndex(index: number): LinksPageSeal {
  return defaultLinksPage.seals[index] ?? {
    id: `seal-${index + 1}`,
    text: "",
    visible: true,
    icon: "card",
  };
}

function defaultItemByIndex(index: number): LinksPageItem {
  return (
    defaultLinksPage.items[index] ?? {
      id: `item-${index + 1}`,
      label: "Link",
      href: "/",
      visible: true,
      variant: "button",
      icon: "cart",
    }
  );
}

export function parseLinksPage(value: unknown): LinksPageConfig {
  const raw = asObject(value);
  const slogan =
    typeof raw.slogan === "string" && raw.slogan.trim()
      ? clip(raw.slogan, MAX_SLOGAN)
      : defaultLinksPage.slogan;

  const sealsRaw = Array.isArray(raw.seals) ? raw.seals : null;
  const seals: LinksPageSeal[] = (sealsRaw ?? defaultLinksPage.seals).map((item, index) => {
    const fallback = defaultSealByIndex(index);
    const row = asObject(item);
    const id =
      typeof row.id === "string" && row.id.trim() ? row.id.trim() : fallback.id;
    const text =
      typeof row.text === "string" && row.text.trim()
        ? clip(row.text, MAX_SEAL)
        : fallback.text;
    return {
      id,
      text,
      visible: row.visible !== false,
      icon: asSealIcon(row.icon, fallback.icon),
    };
  });

  const itemsRaw = Array.isArray(raw.items) ? raw.items : null;
  const items: LinksPageItem[] = (itemsRaw ?? defaultLinksPage.items).map((item, index) => {
    const fallback = defaultItemByIndex(index);
    const row = asObject(item);
    const id =
      typeof row.id === "string" && row.id.trim() ? row.id.trim() : fallback.id;
    const label =
      typeof row.label === "string" && row.label.trim()
        ? clip(row.label, MAX_LABEL)
        : fallback.label;
    const hrefRaw = typeof row.href === "string" ? row.href.trim() : fallback.href;
    const href = isValidLinksHref(hrefRaw) ? hrefRaw : fallback.href;
    return {
      id,
      label,
      href,
      visible: row.visible !== false,
      variant: asVariant(row.variant, fallback.variant),
      icon: asItemIcon(row.icon, fallback.icon),
    };
  });

  return {
    slogan,
    seals: seals.length ? seals : [...defaultLinksPage.seals],
    items: items.length ? items : [...defaultLinksPage.items],
  };
}

export type LinksPageValidation =
  | { ok: true; value: LinksPageConfig }
  | { ok: false; errors: string[] };

export function validateLinksPage(input: LinksPageConfig): LinksPageValidation {
  const errors: string[] = [];
  const slogan = clip(input.slogan ?? "", MAX_SLOGAN);
  if (!slogan) errors.push("Informe o slogan do topo.");
  if ((input.slogan ?? "").length > MAX_SLOGAN) {
    errors.push(`Slogan: no máximo ${MAX_SLOGAN} caracteres.`);
  }

  const seals = (input.seals ?? []).map((seal, index) => {
    const text = clip(seal.text ?? "", MAX_SEAL);
    if (seal.visible !== false && !text) {
      errors.push(`Selo ${index + 1}: informe o texto ou oculte o selo.`);
    }
    if ((seal.text ?? "").length > MAX_SEAL) {
      errors.push(`Selo ${index + 1}: no máximo ${MAX_SEAL} caracteres.`);
    }
    return {
      id: seal.id?.trim() || `seal-${index + 1}`,
      text: text || defaultSealByIndex(index).text,
      visible: seal.visible !== false,
      icon: asSealIcon(seal.icon, defaultSealByIndex(index).icon),
    };
  });

  const items = (input.items ?? []).map((item, index) => {
    const label = clip(item.label ?? "", MAX_LABEL);
    const href = (item.href ?? "").trim();
    if (item.visible !== false && !label) {
      errors.push(`Link ${index + 1}: informe o texto ou oculte o item.`);
    }
    if ((item.label ?? "").length > MAX_LABEL) {
      errors.push(`Link ${index + 1}: no máximo ${MAX_LABEL} caracteres.`);
    }
    if (item.visible !== false && !isValidLinksHref(href)) {
      errors.push(
        `Link ${index + 1}: destino inválido. Use rota interna (/...), http(s) ou WhatsApp/Instagram da loja.`,
      );
    }
    const fallback = defaultItemByIndex(index);
    return {
      id: item.id?.trim() || fallback.id,
      label: label || fallback.label,
      href: isValidLinksHref(href) ? href : fallback.href,
      visible: item.visible !== false,
      variant: asVariant(item.variant, fallback.variant),
      icon: asItemIcon(item.icon, fallback.icon),
    };
  });

  if (!items.length) errors.push("Mantenha ao menos um link na lista.");

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { slogan, seals, items } };
}

export const LINKS_DESTINATION_OPTIONS = [
  { value: "/", label: "Loja (início)" },
  { value: "/sobre", label: "Sobre" },
  { value: "/colecao/velas", label: "Coleção · Velas" },
  { value: "/colecao/lancamentos", label: "Lançamentos" },
  { value: "/contato", label: "Contato" },
  { value: LINKS_WHATSAPP, label: "WhatsApp da loja (Configurações)" },
  { value: LINKS_INSTAGRAM, label: "Instagram da loja (Configurações)" },
] as const;
