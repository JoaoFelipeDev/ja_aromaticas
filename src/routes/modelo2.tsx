import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search, ShoppingBag, Heart, Star, Sparkles, User } from "lucide-react";
import { AnnouncementBar, BackButton, Footer, Icon, InstagramFeed, Logo, Newsletter, Reveal } from "@/components/shop/common";
import { ProductCard } from "@/components/shop/ProductCard";
import { useCart } from "@/components/shop/cart";
import { useAuth } from "@/components/shop/auth";
import { benefits, formatBRL, images, scents, testimonials } from "@/data/mock";
import { fetchProducts } from "@/lib/catalog";

export const Route = createFileRoute("/modelo2")({
  loader: () => fetchProducts().then((products) => ({ products })),
  head: () => ({
    meta: [
      { title: "JS Aromas — Modelo 2 · Acolhedor por Aromas" },
      { name: "description", content: "Encontre o aroma que conta a sua história: velas artesanais calorosas e presenteáveis." },
      { property: "og:title", content: "JS Aromas — Acolhedor por Aromas" },
      { property: "og:description", content: "Encontre o aroma que conta a sua história: velas artesanais calorosas e presenteáveis." },
    ],
  }),
  component: Modelo2,
});

const scentTones = ["bg-nude", "bg-rose/60", "bg-gold/25", "bg-rose/40", "bg-muted"];

function Header() {
  const { setOpen, count } = useCart();
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-3 md:grid-cols-[auto_1fr_auto]">
        <Logo className="h-14" />
        <div className="hidden justify-center md:flex">
          <div className="flex w-full max-w-md items-center gap-2 rounded-full bg-nude/60 px-5 py-2.5">
            <Search className="h-4 w-4 text-gold-deep" strokeWidth={1.4} />
            <input placeholder="Busque por aroma, vela, presente…" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Heart className="hidden h-5 w-5 sm:block" strokeWidth={1.3} />
          <Link to={user ? "/conta" : "/entrar"} aria-label={user ? "Minha conta" : "Entrar"}>
            <User className="h-5 w-5" strokeWidth={1.3} />
          </Link>
          <button onClick={() => setOpen(true)} className="relative" aria-label="Sacola">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.3} />
            <span className="absolute -right-2 -top-2 grid h-4 w-4 place-items-center rounded-full bg-gold text-[0.6rem] text-ivory">{count}</span>
          </button>
        </div>
      </div>
      <nav className="flex justify-center gap-6 overflow-x-auto border-y border-border px-6 py-3 text-sm">
        {["Novidades", "Velas", "Difusores", "Home Spray", "Kits", "Quiz de aromas"].map((l) => (
          <a key={l} href="#" className="whitespace-nowrap hover:text-gold-deep">{l}</a>
        ))}
      </nav>
    </header>
  );
}

function Quiz() {
  const steps = [
    { q: "Qual momento você quer perfumar?", a: ["Relaxar à noite", "Manhã energizante", "Jantar especial", "Home office"] },
    { q: "Que lembrança te acolhe?", a: ["Jardim florido", "Bosque e madeira", "Doces da vó", "Brisa do mar"] },
  ];
  const [step, setStep] = useState(0);
  const done = step >= steps.length;
  return (
    <div id="quiz" className="rounded-3xl bg-rose/40 p-8 md:p-14">
      <div className="mx-auto max-w-2xl text-center">
        <Sparkles className="mx-auto h-8 w-8 text-gold-deep" strokeWidth={1.2} />
        <h2 className="mt-4 text-4xl md:text-5xl">Qual é o seu aroma ideal?</h2>
        {!done ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">Pergunta {step + 1} de {steps.length} · {steps[step]!.q}</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {steps[step]!.a.map((a) => (
                <button key={a} onClick={() => setStep(step + 1)} className="rounded-full border border-gold/50 bg-background px-6 py-4 text-sm transition hover:border-gold hover:bg-gold hover:text-ivory">{a}</button>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-8">
            <p className="text-sm text-muted-foreground">Seu aroma é…</p>
            <p className="mt-2 font-serif text-4xl text-gold-deep">Âmbar & Baunilha</p>
            <button onClick={() => setStep(0)} className="btn-gold mt-6 rounded-full px-8 py-3">Refazer o quiz</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Modelo2() {
  const { add } = useCart();
  const { products } = Route.useLoaderData();
  const kit = products.find((product) => product.id === "kit");
  return (
    <div>
      <AnnouncementBar className="bg-rose text-cafe" />
      <Header />

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 md:grid-cols-2 md:py-24">
        <Reveal>
          <p className="eyebrow">Velas artesanais · cera vegetal</p>
          <h1 className="mt-4 text-5xl leading-[1.05] md:text-7xl">Encontre o aroma que conta a sua história</h1>
          <p className="mt-6 max-w-md text-muted-foreground">Fragrâncias criadas para acolher, presentear e transformar a sua casa em um lugar de afeto.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#" className="btn-gold rounded-full px-8 py-4">Comprar agora</a>
            <a href="#quiz" className="btn-outline-gold rounded-full px-8 py-4">Fazer o quiz</a>
          </div>
        </Reveal>
        <Reveal delay={150} className="grid grid-cols-2 gap-4">
          <img src={images.life1} alt="" className="row-span-2 h-full w-full rounded-3xl object-cover" />
          <img src={images.p2} alt="" className="aspect-square w-full rounded-3xl object-cover" />
          <img src={images.p4} alt="" className="aspect-square w-full rounded-3xl object-cover" />
        </Reveal>
      </section>

      <section className="bg-nude py-5">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-10 gap-y-2 px-6 text-xs uppercase tracking-[0.25em]">
          <span>Cera vegetal</span><span className="text-gold-deep">•</span><span>Feito à mão</span><span className="text-gold-deep">•</span><span>Duração 40h</span><span className="text-gold-deep">•</span><span>Vegano</span>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-10 text-center">
          <p className="eyebrow">Compre por aroma</p>
          <h2 className="mt-3 text-4xl md:text-5xl">Qual família te representa?</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {scents.map((s, i) => (
            <Reveal key={s.name} delay={i * 70}>
              <a href="#" className={`block rounded-2xl ${scentTones[i]} p-6 text-center transition hover:-translate-y-1 hover:shadow-soft`}>
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-background/70">
                  <Icon name={s.icon} className="h-7 w-7 text-gold-deep" />
                </span>
                <h3 className="mt-4 text-2xl">{s.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <p className="eyebrow">Mais amados</p>
            <h2 className="mt-3 text-4xl md:text-5xl">Destaques da semana</h2>
          </div>
          <a href="#" className="hidden text-sm text-gold-deep underline-offset-4 hover:underline sm:block">Ver todos</a>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.slice(0, 8).map((p, i) => <Reveal key={p.id} delay={(i % 4) * 80}><ProductCard product={p} variant="cozy" /></Reveal>)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20"><Quiz /></section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="grid items-center gap-10 overflow-hidden rounded-3xl bg-nude md:grid-cols-2">
          <img src={images.p4} alt="Kit presente" className="h-full max-h-[520px] w-full object-cover" />
          <div className="p-8 md:p-12">
            <p className="eyebrow">Monte seu kit</p>
            <h2 className="mt-3 text-4xl md:text-5xl">Escolha 3 aromas e ganhe 15% off</h2>
            <p className="mt-4 text-muted-foreground">Caixa presente, cartão personalizado e laço dourado inclusos.</p>
            <div className="mt-6 flex items-baseline gap-3">
              <span className="font-serif text-4xl text-gold-deep">{formatBRL(249)}</span>
              <span className="text-muted-foreground line-through">{formatBRL(299)}</span>
            </div>
            <button onClick={() => kit && add(kit)} disabled={!kit} className="btn-gold mt-8 rounded-full px-10 py-4">Montar meu kit</button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-10 text-center"><p className="eyebrow">Por que JS Aromas</p><h2 className="mt-3 text-4xl">Feito com carinho, do pavio à caixa</h2></div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {benefits.map((b) => (
            <div key={b.title} className="rounded-2xl border border-border p-6 text-center">
              <Icon name={b.icon} className="mx-auto h-8 w-8 text-gold" />
              <h3 className="mt-3 text-xl">{b.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-nude/50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-10 text-center"><p className="eyebrow">Quem usa, ama</p><h2 className="mt-3 text-4xl">+2.000 clientes apaixonadas</h2></div>
          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.slice(0, 3).map((t) => (
              <div key={t.name} className="rounded-2xl bg-background p-8">
                <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-gold text-gold" />)}</div>
                <p className="mt-4 text-sm leading-relaxed">“{t.text}”</p>
                <p className="mt-4 font-serif text-lg">{t.name}<span className="text-xs text-muted-foreground"> · {t.city}</span></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20"><Newsletter variant="box" /></section>
      <section className="mx-auto max-w-7xl px-6 pb-20"><InstagramFeed rounded="rounded-2xl" /></section>
      <Footer className="rounded-t-[2.5rem] bg-nude" />
      <BackButton />
    </div>
  );
}
