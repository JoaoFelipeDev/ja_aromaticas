import { createFileRoute, notFound } from "@tanstack/react-router";
import { AnnouncementBar, Footer, SiteHeader } from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { fetchProducts } from "@/lib/catalog";
import { categoryMeta, type CategorySlug } from "@/lib/site";

export const Route = createFileRoute("/colecao/$categoria")({
  loader: async ({ params }) => {
    const slug = params.categoria as CategorySlug;
    if (!(slug in categoryMeta)) throw notFound();
    const products = await fetchProducts();
    const list = slug === "lancamentos" ? products.filter((p) => p.badge === "Novo") : products.filter((p) => p.category === slug);
    return { slug, products: list };
  },
  head: ({ loaderData }) => {
    const meta = loaderData ? categoryMeta[loaderData.slug] : null;
    return {
      meta: [
        { title: `${meta?.name ?? "Coleção"} — JS Aromas` },
        { name: "description", content: meta?.description ?? "" },
      ],
    };
  },
  component: Colecao,
});

function Colecao() {
  const { slug, products } = Route.useLoaderData();
  const meta = categoryMeta[slug];
  return (
    <div>
      <AnnouncementBar />
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-6 py-16">
        <p className="eyebrow">Coleção</p>
        <h1 className="mt-3 text-4xl md:text-6xl">{meta.name}</h1>
        <p className="mt-4 max-w-xl text-muted-foreground">{meta.description}</p>
        <div className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} variant="boutique" />)}
        </div>
        {products.length === 0 && <p className="text-sm text-muted-foreground">Nenhum produto nesta coleção no momento.</p>}
      </main>
      <Footer />
    </div>
  );
}
