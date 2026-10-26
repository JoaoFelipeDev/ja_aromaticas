import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { AnnouncementBar, Footer, SiteHeader } from "@/components/shop/common";
import { useCart } from "@/components/shop/cart";
import { fetchProduct, fetchProducts } from "@/lib/catalog";
import { formatBRL } from "@/data/mock";
import { ProductCard } from "@/components/shop/ProductCard";
import { categoryMeta } from "@/lib/site";

export const Route = createFileRoute("/produto/$id")({
  loader: async ({ params }) => {
    const [product, products] = await Promise.all([fetchProduct({ data: params.id }), fetchProducts()]);
    if (!product) throw notFound();
    return { product, related: products.filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4) };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.product.name ?? "Produto"} — JS Aromas` },
      { name: "description", content: loaderData?.product.description ?? "" },
      { property: "og:title", content: loaderData?.product.name ?? "JS Aromas" },
      { property: "og:description", content: loaderData?.product.description ?? "" },
      { property: "og:image", content: loaderData?.product.image ?? "" },
    ],
  }),
  component: Produto,
});

function Produto() {
  const { product, related } = Route.useLoaderData();
  const { add } = useCart();
  const soldOut = product.stock <= 0;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: [product.image],
    brand: { "@type": "Brand", name: "JS Aromas" },
    offers: {
      "@type": "Offer",
      priceCurrency: "BRL",
      price: product.price,
      availability: soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    },
    aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: 12 },
  };
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <AnnouncementBar />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          <Link to="/colecao/$categoria" params={{ categoria: product.category }} className="hover:text-gold-deep">
            {categoryMeta[product.category].name}
          </Link>
        </p>
        <div className="mt-6 grid gap-12 md:grid-cols-2">
          <div className="relative">
            <div className="absolute -inset-3 rounded-lg border border-gold/40" />
            <img src={product.image} alt={product.name} width={900} height={1125} className="relative w-full rounded-md object-cover" />
          </div>
          <div>
            <p className="eyebrow">{product.note}</p>
            <h1 className="mt-3 text-4xl md:text-6xl">{product.name}</h1>
            <div className="mt-4 flex gap-0.5 text-gold" aria-label={`${product.rating} de 5 estrelas`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`h-4 w-4 ${i < product.rating ? "fill-gold" : "text-gold/35"}`} strokeWidth={1.2} />
              ))}
            </div>
            <p className="mt-6 text-muted-foreground">{product.description}</p>
            {product.burnHours ? <p className="mt-4 text-sm">Queima de até {product.burnHours} horas · cera vegetal · pavio de algodão</p> : null}
            <div className="mt-8 font-serif text-4xl text-gold-deep">{formatBRL(product.price)}</div>
            <p className="mt-2 text-xs text-muted-foreground">{soldOut ? "Produto esgotado" : `${product.stock} em estoque`}</p>
            <button type="button" disabled={soldOut} onClick={() => add(product)} className="btn-gold mt-8 rounded-md px-10 py-4 disabled:opacity-50">
              {soldOut ? "Esgotado" : "Adicionar à sacola"}
            </button>
          </div>
        </div>
        {related.length > 0 && (
          <section className="mt-24">
            <p className="eyebrow">Você também pode gostar</p>
            <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
              {related.map((item) => <ProductCard key={item.id} product={item} variant="boutique" />)}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
