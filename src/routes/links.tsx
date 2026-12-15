import { Link, createFileRoute } from "@tanstack/react-router";
import {
  CreditCard,
  Flame,
  Instagram,
  Leaf,
  ShoppingCart,
  Truck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import logo from "@/assets/logo.png";
import hero1 from "@/assets/hero-1.jpg";
import life1 from "@/assets/life-1.jpg";
import { useSite } from "@/components/shop/site";
import { siteUrl } from "@/lib/site";

const PAGE_TITLE = "JS Aromas — Velas de perfumaria artesanal";
const PAGE_DESCRIPTION = "Velas de perfumaria artesanal, envoltas em ouro e afeto.";

function absoluteAsset(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export const Route = createFileRoute("/links")({
  head: () => {
    const ogImage = absoluteAsset(hero1);
    return {
      meta: [
        { title: PAGE_TITLE },
        { name: "description", content: PAGE_DESCRIPTION },
        { property: "og:type", content: "website" },
        { property: "og:title", content: PAGE_TITLE },
        { property: "og:description", content: PAGE_DESCRIPTION },
        { property: "og:image", content: ogImage },
      ],
      links: [{ rel: "icon", type: "image/png", href: "/favicon.png" }],
    };
  },
  component: LinksPage,
});

const TILE_BTN =
  "js-link-tile flex h-[61px] w-full items-center justify-center gap-3 no-underline";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.91-7.01zm-7.01 15.24h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.02 4.54-3.68 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.76-1.85-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74 1.49.64 2.08.7 2.83.59.43-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" />
    </svg>
  );
}

function TileIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-js-text [&_svg]:h-5 [&_svg]:w-5">
      {children}
    </span>
  );
}

function LucideTileIcon({ Icon }: { Icon: LucideIcon }) {
  return <Icon strokeWidth={1.6} aria-hidden />;
}

type LinkButtonProps = {
  label: string;
  icon: ReactNode;
  to?: "/" | "/sobre";
  href?: string;
};

function LinkButton({ label, icon, to, href }: LinkButtonProps) {
  const content = (
    <>
      <TileIcon>{icon}</TileIcon>
      <span>{label}</span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={TILE_BTN}
        aria-label={label}
      >
        {content}
      </a>
    );
  }

  return (
    <Link to={to ?? "/"} className={TILE_BTN} aria-label={label}>
      {content}
    </Link>
  );
}

function LinksPage() {
  const { company } = useSite();
  // Mesmo padrão do rodapé da loja (sem mensagem pré-preenchida no site).
  const whatsappHref = `https://wa.me/${company.whatsapp}`;

  return (
    <div className="relative isolate min-h-dvh overflow-x-hidden bg-js-bg font-js-links text-js-text antialiased">
      <img
        src={hero1}
        alt=""
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 h-full w-full object-cover opacity-20"
      />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-[390px] flex-col px-6 pb-8 pt-10 sm:max-w-[412px] md:max-w-[430px]">
        <header className="flex items-center justify-between gap-3 sm:gap-4">
          <img
            src={logo}
            alt="JS Aromas"
            width={105}
            height={104}
            className="h-[104px] w-[105px] shrink-0 object-contain"
          />
          <p className="w-[161px] max-w-[45%] shrink-0 self-center text-left text-[12px] font-normal leading-snug text-js-slogan">
            Velas de perfumaria artesanal, envoltas em ouro e afeto.
          </p>
        </header>

        <div
          className="mt-[31px] h-px w-full shrink-0"
          style={{ background: "var(--js-divider-gold)" }}
          aria-hidden
        />

        <ul className="mt-5 flex list-none items-start justify-center gap-6 p-0 sm:gap-8">
          <li className="flex max-w-[140px] flex-col items-center gap-2 text-center">
            <CreditCard
              className="h-5 w-5 text-js-seal-icon sm:h-6 sm:w-6"
              strokeWidth={1.5}
              aria-hidden
            />
            <p className="text-[12px] font-normal leading-snug text-js-seal">
              Parcelamos em até 12x
            </p>
          </li>
          <li className="flex max-w-[140px] flex-col items-center gap-2 text-center">
            <Truck
              className="h-5 w-5 text-js-seal-icon sm:h-6 sm:w-6"
              strokeWidth={1.5}
              aria-hidden
            />
            <p className="text-[12px] font-normal leading-snug text-js-seal">
              Entregamos para
              <br />
              todo o Brasil
            </p>
          </li>
        </ul>

        <nav className="mt-6 flex flex-col gap-[26px]" aria-label="Links JS Aromas">
          <Link
            to="/"
            className="js-link-tile flex min-h-[160px] w-full flex-col items-center justify-center gap-[15px] py-[15px] no-underline"
            aria-label="Conheça Nossa Loja"
          >
            <div
              className="flex h-[94px] w-[270px] max-w-full items-center gap-2 overflow-hidden bg-js-bg/40 px-2"
              style={{ borderRadius: "var(--js-radius-image)" }}
            >
              <img
                src={logo}
                alt=""
                className="h-14 w-14 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1 text-left">
                <p className="text-[13px] font-normal uppercase tracking-[0.12em] text-js-text">
                  JS AROMAS
                </p>
                <p className="mt-0.5 text-[10px] font-normal leading-snug text-js-slogan">
                  A arte de perfumar momentos
                </p>
              </div>
              <img
                src={life1}
                alt="Vela aromática artesanal"
                className="h-[70px] w-[58px] shrink-0 object-cover"
                style={{ borderRadius: "var(--js-radius-image)" }}
              />
            </div>
            <div className="flex items-center justify-center gap-5 text-[12px] font-normal text-js-text">
              <ShoppingCart className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden />
              <span>Conheça Nossa Loja</span>
            </div>
          </Link>

          <LinkButton
            label="Comprar Pelo WhatsApp"
            icon={<WhatsAppIcon />}
            href={whatsappHref}
          />
          <LinkButton
            label="Mais Vendidos"
            icon={<LucideTileIcon Icon={Flame} />}
            to="/"
          />
          <LinkButton
            label="Instagram"
            icon={<LucideTileIcon Icon={Instagram} />}
            href={company.instagram}
          />
          <LinkButton
            label="Sobre a JS Aromas"
            icon={<LucideTileIcon Icon={Leaf} />}
            to="/sobre"
          />
        </nav>
      </div>
    </div>
  );
}
