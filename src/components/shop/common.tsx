import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import * as Icons from "lucide-react";
import { ArrowLeft, Instagram, Facebook, Youtube } from "lucide-react";
import logo from "@/assets/logo.png.asset.json";
import { instagram } from "@/data/mock";

export function Logo({ className = "h-14" }: { className?: string }) {
  return <img src={logo.url} alt="JS Aromas" className={`${className} w-auto object-contain`} />;
}

export function Icon({ name, className }: { name: string; className?: string }) {
  const C = (Icons as unknown as Record<string, Icons.LucideIcon>)[name] ?? Icons.Sparkles;
  return <C className={className} strokeWidth={1.2} />;
}

export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e) return;
      if (e.isIntersecting) { el.classList.add("is-visible"); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

export function AnnouncementBar({ className = "bg-nude text-cafe" }: { className?: string }) {
  return (
    <div className={`py-2 text-center text-[0.68rem] uppercase tracking-[0.28em] ${className}`}>
      Frete grátis acima de R$ 299 <span className="mx-2 text-gold">•</span> Parcele em até 6x
    </div>
  );
}

export function BackButton() {
  return (
    <Link
      to="/"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-gold/50 bg-background/90 px-4 py-2 text-[0.65rem] uppercase tracking-[0.2em] text-cafe shadow-soft backdrop-blur transition hover:border-gold hover:text-gold-deep"
    >
      <ArrowLeft className="h-3 w-3" /> Voltar aos modelos
    </Link>
  );
}

export function Newsletter({ variant = "plain" }: { variant?: "plain" | "box" }) {
  return (
    <div className={`mx-auto max-w-2xl text-center ${variant === "box" ? "rounded-2xl bg-nude p-10 md:p-14" : ""}`}>
      <p className="eyebrow">Newsletter</p>
      <h2 className="mt-3 text-4xl md:text-5xl">Ganhe 10% na primeira compra</h2>
      <p className="mt-3 text-sm text-muted-foreground">Receba lançamentos, rituais e ofertas exclusivas.</p>
      <form onSubmit={(e) => e.preventDefault()} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <input type="email" placeholder="Seu e-mail" className="min-w-0 flex-1 border border-border bg-background px-5 py-3 text-sm outline-none focus:border-gold" />
        <button className="btn-gold px-8 py-3">Quero meu cupom</button>
      </form>
    </div>
  );
}

export function InstagramFeed({ rounded = "" }: { rounded?: string }) {
  return (
    <div>
      <div className="mb-8 text-center">
        <p className="eyebrow">@jsaromas</p>
        <h2 className="mt-2 text-4xl">Siga nosso ritual</h2>
      </div>
      <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {instagram.map((src, i) => (
          <a key={i} href="#" className={`group relative block aspect-square overflow-hidden ${rounded}`}>
            <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
            <span className="absolute inset-0 grid place-items-center bg-cafe/0 transition group-hover:bg-cafe/30">
              <Instagram className="h-6 w-6 text-ivory opacity-0 transition group-hover:opacity-100" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

const footerCols = [
  { title: "Loja", links: ["Velas", "Difusores", "Home Spray", "Kits Presente", "Lançamentos"] },
  { title: "Institucional", links: ["Sobre nós", "Nosso processo", "Sustentabilidade", "Blog"] },
  { title: "Ajuda", links: ["Trocas e devoluções", "Prazos de entrega", "Cuidados com a vela", "Contato"] },
];

export function Footer({ className = "bg-nude/60" }: { className?: string }) {
  return (
    <footer className={`${className} pt-16 pb-24 md:pb-10`}>
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo className="h-24" />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Velas aromáticas artesanais, feitas com cera vegetal e muito afeto, para transformar cada momento em ritual.
          </p>
          <div className="mt-6 flex gap-4 text-gold-deep">
            <Instagram className="h-5 w-5" strokeWidth={1.3} />
            <Facebook className="h-5 w-5" strokeWidth={1.3} />
            <Youtube className="h-5 w-5" strokeWidth={1.3} />
          </div>
        </div>
        {footerCols.map((c) => (
          <div key={c.title}>
            <p className="eyebrow mb-4">{c.title}</p>
            <ul className="space-y-2 text-sm">
              {c.links.map((l) => (
                <li key={l}><a href="#" className="transition hover:text-gold-deep">{l}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-12 max-w-7xl px-6">
        <div className="gold-line" />
        <div className="mt-6 flex flex-col items-center justify-between gap-4 text-xs text-muted-foreground md:flex-row">
          <p>© 2026 JS Aromas. Todos os direitos reservados.</p>
          <div className="flex flex-wrap justify-center gap-2">
            {["Visa", "Master", "Elo", "Amex", "Pix", "Boleto"].map((p) => (
              <span key={p} className="border border-gold/40 px-2 py-1 text-[0.65rem] uppercase tracking-wider">{p}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
