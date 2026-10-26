import { createFileRoute } from "@tanstack/react-router";
import { fetchProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/site";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const origin = siteUrl();
        const products = await fetchProducts();
        const staticPaths = ["/", "/sobre", "/contato", "/privacidade", "/termos", "/trocas", "/prazos", "/cuidados", "/processo", "/sustentabilidade", "/colecao/velas", "/colecao/difusores", "/colecao/home-spray", "/colecao/kits", "/colecao/lancamentos", "/aroma/florais", "/aroma/amadeirados", "/aroma/citricos", "/aroma/gourmand", "/aroma/frescos"];
        const urls = [
          ...staticPaths.map((path) => `${origin}${path}`),
          ...products.map((product) => `${origin}/produto/${product.id}`),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((loc) => `  <url><loc>${loc}</loc></url>`).join("\n")}
</urlset>`;
        return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
      },
    },
  },
});
