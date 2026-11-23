import { describe, expect, it } from "vitest";
import {
  campaignIsLive,
  liveCampaigns,
  parseCampaigns,
  safeCampaignHref,
  todayInSaoPaulo,
  type CampaignSlide,
} from "@/lib/campaigns";

const natal: CampaignSlide = {
  id: "natal",
  title: "Coleção de Natal",
  subtitle: "JS Aromas",
  image_path: "campaigns/natal.jpg",
  href: "/colecao/lancamentos",
  active: true,
  starts_on: "2026-11-01",
  ends_on: "2026-12-26",
};

describe("campanhas da home", () => {
  it("ignora lixo e guarda rascunho com id", () => {
    expect(parseCampaigns(null)).toEqual([]);
    expect(parseCampaigns([{}, natal])[0]?.title).toBe("Coleção de Natal");
    expect(parseCampaigns([{ id: "rascunho" }])).toEqual([
      {
        id: "rascunho",
        title: "Campanha",
        subtitle: "",
        image_path: "",
        href: "/colecao/lancamentos",
        active: true,
        starts_on: null,
        ends_on: null,
      },
    ]);
  });

  it("bloqueia link externo", () => {
    expect(safeCampaignHref("https://evil.example")).toBe("/colecao/lancamentos");
    expect(safeCampaignHref("//cdn")).toBe("/colecao/lancamentos");
    expect(safeCampaignHref("/colecao/kits")).toBe("/colecao/kits");
  });

  it("mostra só no período, em horário de São Paulo", () => {
    expect(campaignIsLive(natal, "2026-10-31")).toBe(false);
    expect(campaignIsLive(natal, "2026-12-01")).toBe(true);
    expect(campaignIsLive(natal, "2026-12-27")).toBe(false);
    expect(campaignIsLive({ ...natal, active: false }, "2026-12-01")).toBe(false);
    expect(campaignIsLive({ ...natal, image_path: "" }, "2026-12-01")).toBe(false);
    expect(
      liveCampaigns(
        [natal, { ...natal, id: "sempre", starts_on: null, ends_on: null, title: "Sempre" }],
        "2026-10-01",
      ).map((slide) => slide.id),
    ).toEqual(["sempre"]);
    expect(todayInSaoPaulo(new Date("2026-12-25T02:00:00.000Z"))).toBe("2026-12-24");
  });
});
