import { describe, expect, it } from "vitest";
import {
  LINKS_INSTAGRAM,
  LINKS_WHATSAPP,
  defaultLinksPage,
  isValidLinksHref,
  parseLinksPage,
  resolveLinksHref,
  validateLinksPage,
} from "@/lib/links-page";

describe("links page config", () => {
  it("usa defaults quando o valor está vazio", () => {
    expect(parseLinksPage(null).slogan).toBe(defaultLinksPage.slogan);
    expect(parseLinksPage({}).items).toHaveLength(5);
  });

  it("valida destinos internos e externos", () => {
    expect(isValidLinksHref("/sobre")).toBe(true);
    expect(isValidLinksHref("//evil")).toBe(false);
    expect(isValidLinksHref("https://instagram.com/_js_aromas_")).toBe(true);
    expect(isValidLinksHref(LINKS_WHATSAPP)).toBe(true);
    expect(isValidLinksHref("ftp://x")).toBe(false);
  });

  it("resolve sentinelas a partir da empresa", () => {
    expect(
      resolveLinksHref(LINKS_WHATSAPP, {
        whatsapp: "5511999999999",
        instagram: "https://instagram.com/_js_aromas_",
      }),
    ).toBe("https://wa.me/5511999999999");
    expect(
      resolveLinksHref(LINKS_WHATSAPP, {
        whatsapp: "54996663727",
        instagram: "https://instagram.com/_js_aromas_",
      }),
    ).toBe("https://wa.me/5554996663727");
    expect(
      resolveLinksHref(LINKS_INSTAGRAM, {
        whatsapp: "5511999999999",
        instagram: "https://instagram.com/_js_aromas_",
      }),
    ).toBe("https://instagram.com/_js_aromas_");
  });

  it("bloqueia salvar com destino inválido", () => {
    const result = validateLinksPage({
      ...defaultLinksPage,
      items: defaultLinksPage.items.map((item, index) =>
        index === 0 ? { ...item, href: "javascript:alert(1)" } : item,
      ),
    });
    expect(result.ok).toBe(false);
  });
});
