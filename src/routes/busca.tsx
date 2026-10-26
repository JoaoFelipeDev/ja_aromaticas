import { createFileRoute } from "@tanstack/react-router";
import { AnnouncementBar, Footer, SiteHeader } from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { fetchProducts } from "@/lib/catalog";
import { matchesProduct } from "@/lib/search";
import { fieldClass } from "@/components/shop/frame";

export const Route = createFileRoute("/busca")({
  validateSearch: (search: Record<string, unknown>) => ({ q: typeof search["q"] === "string" ? search["q"] : "" }),
  loader: () => fetchProducts().then((products) => ({ products })),
  head: () => ({ meta: [{ title: "Busca — JS Aromas" }] }),
  component: Busca,
});

function Busca() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { products } = Route.useLoaderData();
  const needle = q.trim();
  const results = needle ? products.filter((product) => matchesProduct(product, needle)) : products;
  return (
    <div>
      <AnnouncementBar />
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-6 py-16">
        <p className="eyebrow">Busca</p>
        <h1 className="mt-3 text-4xl md:text-6xl">{needle ? `Resultados para “${q}”` : "Buscar na loja"}</h1>
        <form
          className="mt-8 max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            const next = String(new FormData(event.currentTarget).get("q") ?? "");
            void navigate({ to: "/busca", search: { q: next } });
          }}
        >
          <input className={fieldClass} name="q" defaultValue={q} placeholder="Nome ou aroma" aria-label="Buscar" />
        </form>
        <div className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
          {results.map((product) => <ProductCard key={product.id} product={product} variant="boutique" />)}
        </div>
        {results.length === 0 && <p className="mt-8 text-sm text-muted-foreground">Nenhum produto encontrado.</p>}
      </main>
      <Footer />
    </div>
  );
}
