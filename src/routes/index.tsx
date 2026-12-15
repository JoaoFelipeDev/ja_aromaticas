import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import {
  AnnouncementBar,
  Footer,
  Icon,
  InstagramFeed,
  Logo,
  Newsletter,
  Reveal,
  SiteHeader,
} from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { useCart } from "@/components/shop/cart";
import { categories, formatBRL, images, scents, type Product } from "@/data/mock";
import { liveCampaigns } from "@/lib/campaigns";
import { fetchProducts } from "@/lib/catalog";
import { fetchStorefront } from "@/lib/cms";
import { CampaignBanner } from "@/components/shop/campaign-banner";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [products, storefront] = await Promise.all([
      fetchProducts().catch(() => [] as Product[]),
      fetchStorefront(),
    ]);
    return { products, storefront };
  },
  head: () => ({
    meta: [
      { title: "JS Aromas — Velas aromáticas artesanais" },
      { name: "description", content: "Velas de perfumaria artesanal, envoltas em ouro e afeto." },
      { property: "og:title", content: "JS Aromas" },
      {
        property: "og:description",
        content: "Velas de perfumaria artesanal, envoltas em ouro e afeto.",
      },
    ],
  }),
  component: Home,
});

const sparkles = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 53) % 100}%`,
  top: `${(i * 37) % 90}%`,
  delay: `${(i % 6) * 0.7}s`,
  size: 3 + (i % 3) * 2,
}));

function Carousel({ products }: { products: Product[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (d: number) =>
    ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="relative">
      <div className="mb-10 flex items-end justify-between">
        <div>
          <p className="eyebrow">Em destaque</p>
          <h2 className="mt-3 text-4xl md:text-5xl">Objetos de desejo</h2>
        </div>
        <div className="flex gap-2">
          {[
            [-1, ChevronLeft],
            [1, ChevronRight],
          ].map(([d, I]) => {
            const C = I as typeof ChevronLeft;
            return (
              <button
                key={d as number}
                onClick={() => scroll(d as number)}
                aria-label="Navegar"
                className="grid h-11 w-11 place-items-center rounded-full border border-gold text-gold-deep transition hover:bg-gold hover:text-ivory"
              >
                <C className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:none]"
      >
        {products.map((p) => (
          <div key={p.id} className="w-[75%] shrink-0 snap-start sm:w-[45%] lg:w-[23%]">
            <ProductCard product={p} variant="boutique" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Stars({
  count = 5,
  className = "h-4 w-4",
  align = "center",
}: {
  count?: number;
  className?: string;
  align?: "center" | "start";
}) {
  return (
    <div
      className={`flex gap-0.5 text-gold ${align === "start" ? "justify-start" : "justify-center"}`}
      aria-label={`${count} de 5 estrelas`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`${className} ${i < count ? "fill-gold" : "text-gold/35"}`}
          strokeWidth={1.2}
        />
      ))}
    </div>
  );
}

function Reviews({
  testimonials,
}: {
  testimonials: Array<{ name: string; city: string; text: string }>;
}) {
  return (
    <section className="mx-auto max-w-7xl px-6 py-20">
      <div className="mb-10 text-center">
        <p className="eyebrow">Quem usa, ama</p>
        <h2 className="mt-3 text-4xl md:text-5xl">+2.000 clientes apaixonadas</h2>
        <div className="mt-4 flex justify-center">
          <Stars />
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {testimonials.map((t) => (
          <article
            key={t.name}
            className="rounded-lg border border-gold/40 bg-card p-8 text-center"
          >
            <Stars />
            <p className="mt-4 text-sm leading-relaxed">“{t.text}”</p>
            <div className="mx-auto my-5 h-px w-10 bg-gold" />
            <p className="font-serif text-xl">{t.name}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              {t.city}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function Home() {
  const { add } = useCart();
  const { products, storefront } = Route.useLoaderData();
  const signature = products.find((product) => product.id === "sandalo");
  const kit = products.find((product) => product.id === "kit");
  const campaigns = liveCampaigns(storefront.campaigns);
  return (
    <div>
      <AnnouncementBar className="bg-gradient-hero text-cafe border-b border-gold/30" />
      <SiteHeader />

      {campaigns.length ? (
        <CampaignBanner slides={campaigns} />
      ) : (
        <section className="relative overflow-hidden bg-gradient-hero">
          {sparkles.map((s, k) => (
            <span
              key={k}
              className="absolute rounded-full bg-gold animate-sparkle"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                animationDelay: s.delay,
              }}
            />
          ))}
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
            <Reveal className="text-center md:text-left">
              <Logo className="mx-auto h-40 md:mx-0 md:h-52" />
              <h1 className="mt-6 text-5xl leading-[1.05] md:text-6xl">{storefront.hero.title}</h1>
              <p className="mx-auto mt-4 max-w-md text-muted-foreground md:mx-0">
                {storefront.hero.subtitle}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
                <Link
                  to="/colecao/$categoria"
                  params={{ categoria: "velas" }}
                  className="btn-gold rounded-md px-8 py-4"
                >
                  Explorar coleção
                </Link>
                <Link
                  to="/colecao/$categoria"
                  params={{ categoria: "kits" }}
                  className="btn-outline-gold rounded-md px-8 py-4"
                >
                  Presentes
                </Link>
              </div>
            </Reveal>
            <div className="relative mx-auto w-full max-w-sm">
              <div className="absolute -inset-4 rounded-lg border border-gold/50" />
              <img
                src={images.p5}
                alt="Vela assinatura JS Aromas"
                className="relative w-full rounded-md shadow-glow animate-float"
              />
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {categories.map((c) => (
            <Link
              key={c.name}
              to="/colecao/$categoria"
              params={{ categoria: c.slug }}
              className="group relative block aspect-square overflow-hidden rounded-lg border border-gold/40"
            >
              <img
                src={c.image}
                alt={c.name}
                loading="lazy"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-x-3 bottom-3 rounded-md bg-background/90 py-2 text-center eyebrow text-cafe">
                {c.name}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <Carousel products={products} />
      </section>

      {signature ? (
        <section className="bg-nude py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
            <Reveal className="relative p-4">
              <div className="absolute inset-0 rounded-lg border border-gold" />
              <img
                src={signature.image}
                alt={signature.name}
                className="relative aspect-[4/5] w-full rounded-md object-cover"
              />
            </Reveal>
            <Reveal delay={120}>
              <p className="eyebrow">Coleção Assinatura</p>
              <h2 className="mt-3 text-5xl md:text-6xl">{signature.name}</h2>
              <div className="mt-4">
                <Stars count={signature.rating} align="start" />
              </div>
              <div className="mt-5 h-px w-16 bg-gold" />
              <p className="mt-5 text-muted-foreground">
                Nossa criação mais icônica. Saída de pimenta rosa, coração de couro macio e um fundo
                profundo de sândalo cremoso. 60 horas de queima em vidro fosco com tampa dourada.
              </p>
              <div className="mt-6 font-serif text-4xl text-gold-deep">
                {formatBRL(signature.price)}
              </div>
              <button
                type="button"
                disabled={signature.stock <= 0}
                onClick={() => add(signature)}
                className="btn-gold mt-8 rounded-md px-10 py-4 disabled:opacity-50"
              >
                {signature.stock <= 0 ? "Esgotado" : "Adicionar à sacola"}
              </button>
            </Reveal>
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-10 text-center">
          <p className="eyebrow">Compre por aroma</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {scents.map((s) => (
            <Link
              key={s.name}
              to="/aroma/$scent"
              params={{ scent: s.slug }}
              className="flex items-center gap-3 rounded-full border border-gold/50 px-6 py-3 transition hover:border-gold hover:shadow-glow"
            >
              <Icon name={s.icon} className="h-5 w-5 text-gold-deep" />
              <span className="font-serif text-xl">{s.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-cafe py-20 text-ivory">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 md:grid-cols-[auto_1fr]">
          <Logo className="mx-auto h-44 md:h-56" />
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {storefront.benefits.map((b) => (
              <div key={b.title} className="border-l border-gold/50 pl-5">
                <Icon name={b.icon} className="h-7 w-7 text-gold" />
                <h3 className="mt-3 text-2xl text-gold">{b.title}</h3>
                <p className="mt-1 text-sm text-nude/80">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid items-center gap-10 rounded-lg border border-gold/40 bg-gradient-hero p-6 md:grid-cols-2 md:p-12">
          <div>
            <p className="eyebrow">{storefront.kits.title}</p>
            <h2 className="mt-3 text-4xl md:text-5xl">{storefront.kits.description}</h2>
            <p className="mt-4 text-muted-foreground">{storefront.kits.body}</p>
            <Link
              to="/colecao/$categoria"
              params={{ categoria: "kits" }}
              className="btn-gold mt-8 inline-block rounded-md px-10 py-4"
            >
              Escolher kit{kit ? ` · ${formatBRL(kit.price)}` : ""}
            </Link>
          </div>
          <img
            src={images.p4}
            alt="Kit presente"
            loading="lazy"
            className="aspect-[4/3] w-full rounded-md object-cover"
          />
        </div>
      </section>

      <Reviews testimonials={storefront.testimonials} />
      <div className="gold-line mx-auto max-w-5xl" />
      <section className="px-6 py-20">
        <Newsletter />
      </section>
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <InstagramFeed rounded="rounded-md" />
      </section>
      <Footer className="border-t border-gold/40 bg-gradient-hero" company={storefront.company} />
    </div>
  );
}
