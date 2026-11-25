import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Minus, Plus, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatBRL, type Product } from "@/data/mock";
import { toProduct } from "@/lib/catalog";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { useAuth } from "./auth";

type Item = { product: Product; qty: number };
type Ctx = {
  items: Item[];
  ready: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (product: Product) => void;
  count: number;
  clear: () => void;
};

const CartContext = createContext<Ctx | null>(null);
const GUEST_KEY = "js-aromas-cart";

let takenGuest: Item[] | null = null;
let mergePromise: Promise<void> | null = null;

function readGuest(): Item[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "[]") as Item[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.product?.id && item.qty > 0);
  } catch {
    return [];
  }
}

function writeGuest(items: Item[]) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(items));
}

function takeGuestOnce() {
  if (takenGuest) return takenGuest;
  takenGuest = readGuest();
  localStorage.removeItem(GUEST_KEY);
  return takenGuest;
}

function resetGuestHandoff() {
  takenGuest = null;
  mergePromise = null;
}

async function mergeGuest(userId: string, guest: Item[]) {
  if (!guest.length) return;
  const supabase = getBrowserSupabase();
  const { data: existing } = await supabase.from("cart_items").select("product_id, qty").eq("user_id", userId);
  const qty = new Map((existing ?? []).map((row) => [row.product_id as string, row.qty as number]));
  for (const item of guest) qty.set(item.product.id, (qty.get(item.product.id) ?? 0) + item.qty);
  const rows = [...qty.entries()].map(([product_id, amount]) => ({ user_id: userId, product_id, qty: amount }));
  if (rows.length) await supabase.from("cart_items").upsert(rows, { onConflict: "user_id,product_id" });
}

function ensureMerged(userId: string) {
  const guest = takeGuestOnce();
  if (!guest.length) return Promise.resolve();
  mergePromise ??= mergeGuest(userId, guest);
  return mergePromise;
}

async function loadRemote(userId: string): Promise<Item[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("cart_items")
    .select("qty, product:products(id,name,note,price,old_price,badge,rating,image_path,hover_image_path,stock,category,scent,description,burn_hours)")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []).flatMap((row) => {
    const product = Array.isArray(row.product) ? row.product[0] : row.product;
    if (!product) return [];
    return [{ product: toProduct(product), qty: row.qty as number }];
  });
}

async function saveRemote(userId: string, items: Item[]) {
  const supabase = getBrowserSupabase();
  if (!items.length) {
    await supabase.from("cart_items").delete().eq("user_id", userId);
    return;
  }
  await supabase.from("cart_items").upsert(
    items.map((item) => ({ user_id: userId, product_id: item.product.id, qty: item.qty })),
    { onConflict: "user_id,product_id" },
  );
  const { data } = await supabase.from("cart_items").select("product_id").eq("user_id", userId);
  const keep = new Set(items.map((item) => item.product.id));
  const remove = (data ?? []).map((row) => row.product_id as string).filter((id) => !keep.has(id));
  if (remove.length) await supabase.from("cart_items").delete().eq("user_id", userId).in("product_id", remove);
}

function changeQty(items: Item[], product: Product, delta: number): Item[] {
  const found = items.find((item) => item.product.id === product.id);
  if (!found) return delta > 0 ? [...items, { product, qty: delta }] : items;
  return items
    .map((item) => (item.product.id === product.id ? { ...item, qty: item.qty + delta } : item))
    .filter((item) => item.qty > 0);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const skipSave = useRef(true);
  const navigate = useNavigate();
  const adminArea = useRouterState({ select: (state) => state.location.pathname.startsWith("/admin") });

  useEffect(() => {
    if (loading) return;
    let active = true;
    setReady(false);
    void (async () => {
      if (!user) {
        resetGuestHandoff();
        if (!active) return;
        skipSave.current = true;
        // Não apaga itens adicionados enquanto o auth ainda carregava.
        setItems((current) => (current.length ? current : readGuest()));
        setReady(true);
        return;
      }
      await ensureMerged(user.id);
      const next = await loadRemote(user.id);
      if (!active) return;
      skipSave.current = true;
      setItems(next);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [user, loading]);

  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    if (user) void saveRemote(user.id, items);
    else writeGuest(items);
  }, [items, ready, user]);

  const add = (product: Product) => {
    setItems((prev) => changeQty(prev, product, 1));
    setOpen(true);
  };

  const setQty = (product: Product, delta: number) => {
    setItems((prev) => changeQty(prev, product, delta));
  };

  const clear = () => {
    skipSave.current = true;
    localStorage.removeItem(GUEST_KEY);
    setItems([]);
  };

  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const total = items.reduce((sum, item) => sum + item.qty * item.product.price, 0);

  const checkout = () => {
    setOpen(false);
    void navigate({ to: "/checkout" });
  };

  return (
    <CartContext.Provider value={{ items, ready, open, setOpen, add, count, clear }}>
      {children}
      {!adminArea && <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col bg-background sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-serif text-3xl font-normal">Sua sacola</SheetTitle>
            <div className="gold-line" />
          </SheetHeader>
          <div className="flex-1 space-y-5 overflow-y-auto px-4">
            {items.length === 0 && <p className="text-sm text-muted-foreground">Sua sacola está vazia.</p>}
            {items.map(({ product, qty }) => (
              <div key={product.id} className="flex gap-4">
                <img src={product.image} alt={product.name} width={80} height={96} loading="lazy" className="h-24 w-20 shrink-0 object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <p className="font-serif text-lg leading-tight">{product.name}</p>
                    <button aria-label="Remover" onClick={() => setQty(product, -qty)}>
                      <X className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">{product.note}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-3 border border-border px-2 py-1">
                      <button aria-label="Diminuir" onClick={() => setQty(product, -1)}><Minus className="h-3 w-3" /></button>
                      <span className="text-sm">{qty}</span>
                      <button aria-label="Aumentar" onClick={() => setQty(product, 1)}><Plus className="h-3 w-3" /></button>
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
            <p className="text-xs text-muted-foreground">Prazo após o pagamento: 3 a 18 dias úteis, conforme a UF.</p>
            <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={items.length === 0} onClick={checkout}>
              Finalizar compra
            </button>
          </div>
        </SheetContent>
      </Sheet>}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be inside CartProvider");
  return ctx;
}
