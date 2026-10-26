import { Link } from "@tanstack/react-router";
import { ShoppingBag, Star } from "lucide-react";
import { formatBRL, type Product } from "@/data/mock";
import { useCart } from "./cart";

type Variant = "editorial" | "cozy" | "boutique";

function Badge({ text, variant }: { text: string; variant: Variant }) {
  const style =
    variant === "cozy"
      ? "rounded-full bg-gold text-ivory px-3 py-1"
      : variant === "boutique"
        ? "rounded-sm border border-gold bg-background/90 text-gold-deep px-2 py-1"
        : "bg-background/90 text-cafe px-2 py-1";
  return <span className={`absolute left-3 top-3 z-10 text-[0.6rem] uppercase tracking-[0.2em] ${style}`}>{text}</span>;
}

export function ProductCard({ product, variant = "editorial" }: { product: Product; variant?: Variant }) {
  const { add } = useCart();
  const soldOut = product.stock <= 0;

  const imgWrap = (
    <Link to="/produto/$id" params={{ id: product.id }} className={`relative block aspect-[4/5] overflow-hidden ${variant === "cozy" ? "rounded-2xl" : variant === "boutique" ? "rounded-md" : ""}`}>
      {product.badge && <Badge text={product.badge} variant={variant} />}
      {soldOut && <span className="absolute inset-x-3 bottom-3 z-10 bg-background/90 px-2 py-1 text-center text-[0.6rem] uppercase tracking-[0.2em]">Esgotado</span>}
      <img src={product.image} alt={product.name} width={640} height={800} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:opacity-0" />
      <img src={product.hoverImage} alt="" width={640} height={800} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition duration-700 group-hover:scale-100 group-hover:opacity-100" />
    </Link>
  );

  if (variant === "cozy") {
    return (
      <div className="group rounded-2xl bg-nude/60 p-3 transition hover:shadow-soft">
        {imgWrap}
        <div className="px-2 pb-2 pt-4">
          <div className="flex gap-0.5 text-gold">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={`h-3.5 w-3.5 ${i < product.rating ? "fill-gold" : ""}`} strokeWidth={1.2} />
            ))}
          </div>
          <Link to="/produto/$id" params={{ id: product.id }}><h3 className="mt-2 text-xl leading-tight">{product.name}</h3></Link>
          <p className="text-xs text-muted-foreground">{product.note}</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-lg text-gold-deep">{formatBRL(product.price)}</span>
            {product.oldPrice && <span className="text-xs text-muted-foreground line-through">{formatBRL(product.oldPrice)}</span>}
          </div>
          <button type="button" disabled={soldOut} onClick={() => add(product)} className="btn-gold mt-4 w-full rounded-full py-3 disabled:opacity-50">
            {soldOut ? "Esgotado" : "Adicionar à sacola"}
          </button>
        </div>
      </div>
    );
  }

  if (variant === "boutique") {
    return (
      <div className="group rounded-lg border border-gold/40 bg-card p-3 transition duration-500 hover:border-gold hover:shadow-glow">
        {imgWrap}
        <div className="pt-4 text-center">
          <p className="eyebrow text-[0.6rem]">{product.note}</p>
          <Link to="/produto/$id" params={{ id: product.id }}><h3 className="mt-2 text-2xl leading-tight">{product.name}</h3></Link>
          <div className="mt-2 flex justify-center gap-0.5 text-gold" aria-label={`${product.rating} de 5 estrelas`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={`h-3.5 w-3.5 ${i < product.rating ? "fill-gold" : "text-gold/35"}`} strokeWidth={1.2} />
            ))}
          </div>
          <div className="mx-auto my-3 h-px w-10 bg-gold" />
          <div className="flex items-center justify-between px-1">
            <span className="text-gold-deep">{formatBRL(product.price)}</span>
            <button type="button" disabled={soldOut} onClick={() => add(product)} aria-label={soldOut ? "Esgotado" : "Adicionar"} className="grid h-10 w-10 place-items-center rounded-full border border-gold text-gold-deep transition hover:bg-gold hover:text-ivory disabled:opacity-40">
              <ShoppingBag className="h-4 w-4" strokeWidth={1.3} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group">
      <div className="relative">
        {imgWrap}
        <button type="button" disabled={soldOut} onClick={() => add(product)} className="absolute inset-x-0 bottom-0 translate-y-full bg-background/95 py-3 text-[0.65rem] uppercase tracking-[0.25em] text-cafe opacity-0 transition duration-500 group-hover:translate-y-0 group-hover:opacity-100 disabled:opacity-50">
          {soldOut ? "Esgotado" : "Adicionar"}
        </button>
      </div>
      <div className="pt-4 text-center">
        <Link to="/produto/$id" params={{ id: product.id }}><h3 className="text-lg">{product.name}</h3></Link>
        <p className="mt-1 text-xs text-muted-foreground">{product.note}</p>
        <p className="mt-2 text-sm tracking-wider text-gold-deep">{formatBRL(product.price)}</p>
      </div>
    </div>
  );
}
