import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import * as Icons from "lucide-react";
import { ArrowLeft, Instagram, Facebook, Youtube, Search, ShoppingBag, User } from "lucide-react";
import logo from "@/assets/logo.png";
import { instagram } from "@/data/mock";
import { formatWhatsAppDisplay, whatsAppMeUrl } from "@/lib/brazil";
import { useAuth } from "./auth";
import { useCart } from "./cart";
import { useSite } from "./site";

export function Logo({ className = "h-14" }: { className?: string }) {
  return <img src={logo} alt="JS Aromas" className={`${className} w-auto object-contain`} />;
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
  const { announcement } = useSite();
  return (
    <div className={`py-2 text-center text-[0.68rem] uppercase tracking-[0.28em] ${className}`}>
      {announcement}
    </div>
  );
}

export function BackButton() {
  return (
    <Link
      to="/"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-gold/50 bg-background/90 px-4 py-2 text-[0.65rem] uppercase tracking-[0.2em] text-cafe shadow-soft backdrop-blur transition hover:border-gold hover:text-gold-deep"
    >
      <ArrowLeft className="h-3 w-3" /> Voltar à loja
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
  const { company } = useSite();
  return (
    <div>
      <div className="mb-8 text-center">
        <p className="eyebrow">{company.instagramHandle}</p>
        <h2 className="mt-2 text-4xl">Siga nosso ritual</h2>
      </div>
      <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {instagram.map((src, i) => (
          <a key={i} href={company.instagram} target="_blank" rel="noreferrer" className={`group relative block aspect-square overflow-hidden ${rounded}`}>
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
  {
    title: "Loja",
    links: [
      { label: "Velas", to: "/colecao/$categoria" as const, params: { categoria: "velas" } },
      { label: "Difusores", to: "/colecao/$categoria" as const, params: { categoria: "difusores" } },
      { label: "Home Spray", to: "/colecao/$categoria" as const, params: { categoria: "home-spray" } },
      { label: "Kits Presente", to: "/colecao/$categoria" as const, params: { categoria: "kits" } },
      { label: "Lançamentos", to: "/colecao/$categoria" as const, params: { categoria: "lancamentos" } },
    ],
  },
  {
    title: "Institucional",
    links: [
      { label: "Sobre nós", to: "/sobre" as const },
      { label: "Nosso processo", to: "/processo" as const },
      { label: "Sustentabilidade", to: "/sustentabilidade" as const },
      { label: "Privacidade", to: "/privacidade" as const },
      { label: "Termos", to: "/termos" as const },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { label: "Trocas e devoluções", to: "/trocas" as const },
      { label: "Prazos de entrega", to: "/prazos" as const },
      { label: "Cuidados com a vela", to: "/cuidados" as const },
      { label: "Contato", to: "/contato" as const },
    ],
  },
];

export function SiteHeader() {
  const { setOpen, count } = useCart();
  const { user } = useAuth();
  const isAdmin = user?.app_metadata?.["role"] === "admin";
  const navigate = useNavigate();
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    void navigate({ to: "/busca", search: { q } });
  };
  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-background/90 backdrop-blur">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-3 md:grid-cols-[auto_1fr_auto]">
        <Link to="/" aria-label="JS Aromas"><Logo className="h-14" /></Link>
        <nav className="hidden justify-center gap-8 text-[0.68rem] uppercase tracking-[0.25em] md:flex">
          <Link to="/colecao/$categoria" params={{ categoria: "velas" }} className="transition hover:text-gold-deep">Velas</Link>
          <Link to="/colecao/$categoria" params={{ categoria: "difusores" }} className="transition hover:text-gold-deep">Difusores</Link>
          <Link to="/colecao/$categoria" params={{ categoria: "kits" }} className="transition hover:text-gold-deep">Presentes</Link>
          <Link to="/produto/$id" params={{ id: "sandalo" }} className="transition hover:text-gold-deep">Assinatura</Link>
          <Link to="/sobre" className="transition hover:text-gold-deep">Sobre</Link>
        </nav>
        <div className="flex items-center gap-4 text-gold-deep">
          <form onSubmit={search} className="hidden sm:block">
            <label className="sr-only" htmlFor="site-search">Buscar</label>
            <div className="flex items-center gap-2 border-b border-gold/40">
              <Search className="h-4 w-4" strokeWidth={1.3} />
              <input id="site-search" name="q" placeholder="Buscar" className="w-28 bg-transparent py-1 text-sm text-cafe outline-none placeholder:text-muted-foreground" />
            </div>
          </form>
          <Link to="/busca" search={{ q: "" }} className="sm:hidden" aria-label="Buscar"><Search className="h-4 w-4" strokeWidth={1.3} /></Link>
          {isAdmin && <Link to="/admin" className="hidden text-[0.65rem] uppercase tracking-[0.18em] sm:inline">Painel</Link>}
          <Link to={user ? "/conta" : "/entrar"} aria-label={user ? "Minha conta" : "Entrar"}>
            <User className="h-4 w-4" strokeWidth={1.3} />
          </Link>
          <button type="button" onClick={() => setOpen(true)} className="relative flex items-center gap-2 rounded-full border border-gold/50 px-3 py-1.5" aria-label="Sacola">
            <ShoppingBag className="h-4 w-4" strokeWidth={1.3} /><span className="text-xs">{count}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function CookieNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(localStorage.getItem("js-aromas-cookies") !== "ok");
  }, []);
  if (!visible) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-gold/40 bg-background/95 px-6 py-4 shadow-soft backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Usamos cookies essenciais da sessão. Em produção, a hospedagem pode medir visitas. Veja a{" "}
          <Link to="/privacidade" className="text-gold-deep underline-offset-4 hover:underline">política de privacidade</Link>.
        </p>
        <button
          type="button"
          className="btn-gold shrink-0 px-5 py-2 text-xs"
          onClick={() => {
            localStorage.setItem("js-aromas-cookies", "ok");
            setVisible(false);
          }}
        >
          Entendi
        </button>
      </div>
    </div>
  );
}

export function Footer({
  className = "bg-nude/60",
  company: companyProp,
}: {
  className?: string;
  /** Preferir o company do loader SSR (evita placeholder do SiteProvider). */
  company?: import("@/lib/admin/types").CompanySettings;
}) {
  const site = useSite();
  const company = companyProp ?? site.company;
  const whatsappHref = whatsAppMeUrl(company.whatsapp) ?? `https://wa.me/${company.whatsapp}`;
  const whatsappLabel = formatWhatsAppDisplay(company.whatsapp);
  return (
    <footer className={`${className} pt-16 pb-24 md:pb-10`}>
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-5">
        <div className="md:col-span-2">
          <Link to="/" aria-label="JS Aromas"><Logo className="h-24" /></Link>
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Velas aromáticas artesanais, feitas com cera vegetal e muito afeto, para transformar cada momento em ritual.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            {company.legalName} · {company.cnpj}<br />
            {company.address}<br />
            <a className="hover:text-gold-deep" href={`mailto:${company.email}`}>{company.email}</a>
            {" · "}
            <a className="hover:text-gold-deep" href={whatsappHref}>
              {whatsappLabel}
            </a>
          </p>
          <div className="mt-6 flex gap-4 text-gold-deep">
            <a href={company.instagram} aria-label="Instagram" target="_blank" rel="noreferrer"><Instagram className="h-5 w-5" strokeWidth={1.3} /></a>
            <Facebook className="h-5 w-5" strokeWidth={1.3} />
            <Youtube className="h-5 w-5" strokeWidth={1.3} />
          </div>
        </div>
        {footerCols.map((c) => (
          <div key={c.title}>
            <p className="eyebrow mb-4">{c.title}</p>
            <ul className="space-y-2 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  {"params" in l && l.params
                    ? <Link to={l.to} params={l.params} className="transition hover:text-gold-deep">{l.label}</Link>
                    : <Link to={l.to} className="transition hover:text-gold-deep">{l.label}</Link>}
                </li>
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
            {["Visa", "Master", "Elo", "Amex", "Pix"].map((p) => (
              <span key={p} className="border border-gold/40 px-2 py-1 text-[0.65rem] uppercase tracking-wider">{p}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
