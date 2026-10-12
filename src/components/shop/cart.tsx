import { createContext, useContext, useState, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { products, formatBRL, type Product } from "@/data/mock";

type Item = { product: Product; qty: number };
type Ctx = { items: Item[]; open: boolean; setOpen: (o: boolean) => void; add: (p: Product) => void; count: number };

const CartContext = createContext<Ctx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([
    { product: products[0]!, qty: 1 },
    { product: products[6]!, qty: 1 },
  ]);
  const [open, setOpen] = useState(false);

  const add = (p: Product) => {
    setItems((prev) => {
      const found = prev.find((i) => i.product.id === p.id);
      return found
        ? prev.map((i) => (i.product.id === p.id ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { product: p, qty: 1 }];
    });
    setOpen(true);
  };
  const setQty = (id: string, d: number) =>
    setItems((prev) =>
      prev.map((i) => (i.product.id === id ? { ...i, qty: i.qty + d } : i)).filter((i) => i.qty > 0),
    );

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.qty * i.product.price, 0);

  return (
    <CartContext.Provider value={{ items, open, setOpen, add, count }}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col bg-background sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-serif text-3xl font-normal">Sua sacola</SheetTitle>
            <div className="gold-line" />
          </SheetHeader>
          <div className="flex-1 space-y-5 overflow-y-auto px-4">
            {items.length === 0 && <p className="text-sm text-muted-foreground">Sua sacola está vazia.</p>}
            {items.map(({ product, qty }) => (
              <div key={product.id} className="flex gap-4">
                <img src={product.image} alt={product.name} className="h-24 w-20 shrink-0 object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <p className="font-serif text-lg leading-tight">{product.name}</p>
                    <button aria-label="Remover" onClick={() => setQty(product.id, -qty)}>
                      <X className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">{product.note}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-3 border border-border px-2 py-1">
                      <button aria-label="Diminuir" onClick={() => setQty(product.id, -1)}><Minus className="h-3 w-3" /></button>
                      <span className="text-sm">{qty}</span>
                      <button aria-label="Aumentar" onClick={() => setQty(product.id, 1)}><Plus className="h-3 w-3" /></button>
                    </div>
                    <span className="text-sm text-gold-deep">{formatBRL(product.price * qty)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-4 border-t border-border p-4">
            <div className="flex justify-between font-serif text-xl">
              <span>Subtotal</span>
              <span>{formatBRL(total)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {total >= 299 ? "Você ganhou frete grátis ✦" : `Faltam ${formatBRL(299 - total)} para frete grátis`}
            </p>
            <button className="btn-gold w-full py-4">Finalizar compra</button>
          </div>
        </SheetContent>
      </Sheet>
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be inside CartProvider");
  return ctx;
}
