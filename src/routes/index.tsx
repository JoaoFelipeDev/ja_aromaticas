import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo, Reveal } from "@/components/shop/common";
import { images } from "@/data/mock";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JS Aromas — Escolha o modelo da loja" },
      { name: "description", content: "Três propostas de layout para a loja online de velas aromáticas JS Aromas." },
      { property: "og:title", content: "JS Aromas — Escolha o modelo da loja" },
      { property: "og:description", content: "Três propostas de layout para a loja online de velas aromáticas JS Aromas." },
    ],
  }),
  component: Index,
});

const models = [
  { to: "/modelo1" as const, n: "01", name: "Editorial Minimalista", desc: "Silencioso, refinado, luxo discreto.", img: images.hero1 },
  { to: "/modelo2" as const, n: "02", name: "Acolhedor por Aromas", desc: "Caloroso, jovem e presenteável.", img: images.life1 },
  { to: "/modelo3" as const, n: "03", name: "Boutique Dourada", desc: "Premium, feminino, presente de luxo.", img: images.p5 },
];

function Index() {
  return (
    <main className="min-h-screen bg-gradient-hero px-6 py-16">
      <div className="mx-auto max-w-6xl text-center">
        <Logo className="mx-auto h-32" />
        <p className="eyebrow mt-8">Protótipo · Página inicial</p>
        <h1 className="mt-3 text-4xl md:text-6xl">Escolha um modelo</h1>
        <div className="gold-line mx-auto mt-6 w-40" />
        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {models.map((m, i) => (
            <Reveal key={m.to} delay={i * 120}>
              <Link to={m.to} className="group block border border-gold/40 bg-card p-4 text-left transition duration-500 hover:border-gold hover:shadow-glow">
                <div className="aspect-[4/5] overflow-hidden">
                  <img src={m.img} alt={m.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                </div>
                <div className="pt-5">
                  <p className="eyebrow">Modelo {m.n}</p>
                  <h2 className="mt-2 text-3xl">{m.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
                  <span className="btn-outline-gold mt-5 inline-block px-6 py-3">Ver modelo</span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </main>
  );
}
