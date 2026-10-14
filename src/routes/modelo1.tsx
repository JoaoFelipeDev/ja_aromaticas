import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search, ShoppingBag, Menu, User } from "lucide-react";
import { AnnouncementBar, BackButton, Footer, Icon, InstagramFeed, Logo, Newsletter, Reveal } from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { useCart } from "@/components/shop/cart";
import { useAuth } from "@/components/shop/auth";
import { benefits, categories, images, scents, testimonials } from "@/data/mock";
import { fetchProducts } from "@/lib/catalog";

export const Route = createFileRoute("/modelo1")({
  loader: () => fetchProducts().then((products) => ({ products })),
  head: () => ({
    meta: [
      { title: "JS Aromas — Modelo 1 · Editorial Minimalista" },
      { name: "description", content: "Velas aromáticas artesanais em uma vitrine silenciosa e refinada." },
      { property: "og:title", content: "JS Aromas — Editorial Minimalista" },
      { property: "og:description", content: "Velas aromáticas artesanais em uma vitrine silenciosa e refinada." },
    ],
  }),
  component: Modelo1,
});

function Header() {
  const { setOpen, count } = useCart();
  const { user } = useAuth();
  const [mega, setMega] = useState(false);
  const left = ["Velas", "Difusores", "Home Spray"];
  const right = ["Kits", "Aromas", "Sobre"];
  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-background/95 backdrop-blur" onMouseLeave={() => setMega(false)}>
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-6 py-3">
        <nav className="hidden gap-8 text-[0.68rem] uppercase tracking-[0.25em] md:flex">
          {left.map((l) => <a key={l} href="#" onMouseEnter={() => setMega(true)} className="hover:text-gold-deep">{l}</a>)}
        </nav>
        <Menu className="h-5 w-5 md:hidden" strokeWidth={1.2} />
        <Logo className="h-16" />
        <div className="flex items-center justify-end gap-8">
          <nav className="hidden gap-8 text-[0.68rem] uppercase tracking-[0.25em] lg:flex">
            {right.map((l) => <a key={l} href="#" onMouseEnter={() => setMega(true)} className="hover:text-gold-deep">{l}</a>)}
          </nav>
          <div className="flex gap-4">
            <Search className="hidden h-4 w-4 sm:block" strokeWidth={1.2} />
            <Link to={user ? "/conta" : "/entrar"} aria-label={user ? "Minha conta" : "Entrar"}>
              <User className="h-4 w-4" strokeWidth={1.2} />
            </Link>
            <button onClick={() => setOpen(true)} className="relative" aria-label="Sacola">
              <ShoppingBag className="h-4 w-4" strokeWidth={1.2} />
              <span className="absolute -right-2 -top-2 text-[0.6rem] text-gold-deep">{count}</span>
            </button>
          </div>
        </div>
      </div>
      {mega && (
        <div className="absolute inset-x-0 top-full hidden border-b border-gold/30 bg-background md:block">
          <div className="mx-auto grid max-w-7xl grid-cols-4 gap-10 px-6 py-10">
            {[["Velas", "Clássicas", "Grandes", "Mini velas", "Edição limitada"], ["Aromas", "Florais", "Amadeirados", "Cítricos", "Gourmand"], ["Casa", "Difusores", "Home Spray", "Acessórios"]].map(([t, ...ls]) => (
              <div key={t}>
                <p className="eyebrow mb-4">{t}</p>
                {ls.map((l) => <a key={l} href="#" className="block py-1 font-serif text-lg hover:text-gold-deep">{l}</a>)}
              </div>
            ))}
            <img src={images.life2} alt="" className="aspect-square w-full object-cover" />
          </div>
        </div>
      )}
    </header>
  );
}

function Story({ img, eyebrow, title, text, reverse }: { img: string; eyebrow: string; title: string; text: string; reverse?: boolean }) {
  return (
    <Reveal className={`grid items-center gap-10 md:grid-cols-2 ${reverse ? "md:[&>*:first-child]:order-2" : ""}`}>
      <img src={img} alt={title} loading="lazy" className="aspect-[4/5] w-full object-cover md:aspect-square" />
      <div className="mx-auto max-w-md text-center md:text-left">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-4 text-4xl leading-tight md:text-5xl">{title}</h2>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{text}</p>
        <a href="#" className="mt-8 inline-block border-b border-gold pb-1 text-[0.68rem] uppercase tracking-[0.25em] hover:text-gold-deep">Descobrir</a>
      </div>
    </Reveal>
  );
}

function Modelo1() {
  const { products } = Route.useLoaderData();
  return (
    <div>
      <AnnouncementBar className="bg-background text-cafe border-b border-gold/30" />
      <Header />

      <section className="relative h-[88vh] min-h-[520px]">
        <img src={images.hero1} alt="Vela JS Aromas acesa" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-ivory/70 via-ivory/20 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-7xl items-end px-6 pb-20">
          <div className="max-w-md">
            <p className="eyebrow">Nova coleção · Outono</p>
            <h1 className="mt-4 text-5xl leading-[1.05] md:text-7xl">A luz lenta das tardes</h1>
            <a href="#" className="btn-outline-gold mt-8 inline-block bg-background/40 px-8 py-4">Descobrir a coleção</a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {categories.map((c, i) => (
            <Reveal key={c.name} delay={i * 80}>
              <a href="#" className="group block text-center">
                <div className="aspect-[3/4] overflow-hidden"><img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /></div>
                <p className="eyebrow mt-4 text-cafe">{c.name}</p>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="gold-line mx-auto max-w-5xl" />

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-14 text-center">
          <p className="eyebrow">Seleção</p>
          <h2 className="mt-3 text-4xl md:text-5xl">Os favoritos da casa</h2>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-14 md:grid-cols-4">
          {products.slice(0, 8).map((p, i) => <Reveal key={p.id} delay={(i % 4) * 80}><ProductCard product={p} /></Reveal>)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-24 px-6 py-12">
        <Story img={images.life2} eyebrow="O atelier" title="Vertidas à mão, uma a uma" text="Em pequenos lotes, nossas velas nascem de cera vegetal, pavio de algodão e essências selecionadas — um ofício paciente, como deve ser." />
        <Story reverse img={images.p4} eyebrow="Presentear" title="Kits que contam histórias" text="Caixas desenhadas para emocionar: três aromas, papel de seda e um laço dourado. O presente perfeito, pronto para entregar." />
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-14 text-center"><p className="eyebrow">Por que JS Aromas</p></div>
        <div className="grid gap-10 md:grid-cols-4">
          {benefits.map((b) => (
            <div key={b.title} className="text-center">
              <Icon name={b.icon} className="mx-auto h-7 w-7 text-gold" />
              <h3 className="mt-4 text-2xl">{b.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="gold-line mx-auto max-w-5xl" />

      <section className="mx-auto max-w-5xl px-6 py-24 text-center">
        <p className="eyebrow">Compre por aroma</p>
        <div className="mt-10 flex flex-wrap justify-center gap-x-10 gap-y-4">
          {scents.map((s) => <a key={s.name} href="#" className="font-serif text-3xl italic transition hover:text-gold-deep md:text-4xl">{s.name}</a>)}
        </div>
      </section>

      <section className="bg-muted py-24">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <p className="eyebrow">Depoimentos</p>
          <blockquote className="mt-6 font-serif text-3xl italic leading-snug md:text-4xl">“{testimonials[0]!.text}”</blockquote>
          <p className="mt-6 text-xs uppercase tracking-[0.25em] text-muted-foreground">{testimonials[0]!.name} — {testimonials[0]!.city}</p>
        </div>
      </section>

      <section className="px-6 py-24"><Newsletter /></section>
      <section className="mx-auto max-w-7xl px-6 pb-24"><InstagramFeed /></section>
      <Footer className="border-t border-gold/30 bg-background" />
      <BackButton />
    </div>
  );
}
