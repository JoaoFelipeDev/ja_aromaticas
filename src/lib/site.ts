export const company = {
  name: "JS Aromas",
  legalName: "JS Aromas",
  email: "contato@jsaromas.com.br",
  whatsapp: "5511999999999",
  whatsappDisplay: "(11) 99999-9999",
  instagram: "https://instagram.com/_js_aromas_",
  instagramHandle: "@_js_aromas_",
  address: "São Marcos, RS",
  cnpj: "Informado na nota fiscal",
  originCep: "95190000",
  originCity: "São Marcos",
};

export const orderStatusLabel: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  em_separacao: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export function siteUrl() {
  const fromVite = import.meta.env["VITE_SITE_URL"];
  if (typeof fromVite === "string" && fromVite.length > 0) return fromVite.replace(/\/$/, "");
  if (typeof process !== "undefined") {
    const fromProcess = process.env["VITE_SITE_URL"] ?? process.env["SITE_URL"];
    if (fromProcess) return fromProcess.replace(/\/$/, "");
    // Na Vercel, sem VITE_SITE_URL, usa o host do deploy (HTTPS).
    // localhost nas back_urls quebra a preferência do Mercado Pago.
    const vercel = process.env["VERCEL_URL"]?.trim();
    if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }
  return "http://localhost:8080";
}

export const categoryMeta = {
  velas: { name: "Velas", description: "Velas aromáticas artesanais de cera vegetal e pavio de algodão." },
  difusores: { name: "Difusores", description: "Difusores de ambiente para um perfume contínuo, sem chama." },
  "home-spray": { name: "Home Spray", description: "Sprays para tecidos e ambientes, em um gesto." },
  kits: { name: "Kits Presente", description: "Caixas prontas para presentear, com laço dourado." },
  lancamentos: { name: "Lançamentos", description: "As novidades da casa, recém-saídas do atelier." },
} as const;

export const scentMeta = {
  florais: { name: "Florais", description: "Delicados e românticos." },
  amadeirados: { name: "Amadeirados", description: "Profundos e acolhedores." },
  citricos: { name: "Cítricos", description: "Vibrantes e luminosos." },
  gourmand: { name: "Gourmand", description: "Doces e envolventes." },
  frescos: { name: "Frescos", description: "Leves e revigorantes." },
} as const;

export type CategorySlug = keyof typeof categoryMeta;
export type ScentSlug = keyof typeof scentMeta;
