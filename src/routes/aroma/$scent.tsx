import { createFileRoute, notFound } from "@tanstack/react-router";
import { AnnouncementBar, Footer, SiteHeader } from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { fetchProducts } from "@/lib/catalog";
import { scentMeta, type ScentSlug } from "@/lib/site";

export const Route = createFileRoute("/aroma/$scent")({
  loader: async ({ params }) => {
    const slug = params.scent as ScentSlug;
    if (!(slug in scentMeta)) throw notFound();
    const products = await fetchProducts();
    return { slug, products: products.filter((p) => p.scent === slug) };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData ? scentMeta[loaderData.slug].name : "Aromas"} — JS Aromas` },
      { name: "description", content: loaderData ? scentMeta[loaderData.slug].description : "" },
    ],
  }),
  component: Aroma,
});

function Aroma() {
  const { slug, products } = Route.useLoaderData();
  const meta = scentMeta[slug];
  return (
    <div>
      <AnnouncementBar />
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-6 py-16">
        <p className="eyebrow">Compre por aroma</p>
        <h1 className="mt-3 text-4xl md:text-6xl">{meta.name}</h1>
        <p className="mt-4 max-w-xl text-muted-foreground">{meta.description}</p>
        <div className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} variant="boutique" />)}
        </div>
      </main>
      <Footer />
    </div>
  );
}
