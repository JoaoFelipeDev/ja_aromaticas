import { createServerFn } from "@tanstack/react-start";
import { supabaseUrl } from "@/lib/env";
import type { Product } from "@/data/mock";

type ProductRow = {
  id: string;
  name: string;
  note: string;
  price: number;
  old_price: number | null;
  badge: string | null;
  rating: number;
  image_path: string;
  hover_image_path: string;
};

export type OrderItemRow = {
  id: string;
  name: string;
  unit_price: number;
  qty: number;
};

export type OrderRow = {
  id: string;
  status: string;
  subtotal: number;
  freight_free: boolean;
  customer_name: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  zip: string;
  created_at: string;
  order_items: OrderItemRow[];
};

export type ProfileRow = {
  full_name: string | null;
  phone: string | null;
};

export function productImageUrl(path: string) {
  return `${supabaseUrl}/storage/v1/object/public/produtos/${path}`;
}

export function toProduct(row: ProductRow): Product {
  const badge = row.badge === "Novo" || row.badge === "Mais vendido" ? row.badge : undefined;
  return {
    id: row.id,
    name: row.name,
    note: row.note,
    price: row.price,
    rating: row.rating,
    image: productImageUrl(row.image_path),
    hoverImage: productImageUrl(row.hover_image_path),
    ...(row.old_price != null ? { oldPrice: row.old_price } : {}),
    ...(badge ? { badge } : {}),
  };
}

const productColumns = "id,name,note,price,old_price,badge,rating,image_path,hover_image_path";

export const fetchProducts = createServerFn({ method: "GET" }).handler(async () => {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("products")
    .select(productColumns)
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(error.message);
  return ((data ?? []) as ProductRow[]).map(toProduct);
});

export const fetchAccount = createServerFn({ method: "GET" }).handler(async () => {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { email: null as string | null, profile: null as ProfileRow | null, orders: [] as OrderRow[] };

  const [{ data: profile }, { data: orders, error }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", auth.user.id).maybeSingle(),
    supabase
      .from("orders")
      .select("id, status, subtotal, freight_free, customer_name, phone, address_line, city, state, zip, created_at")
      .order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  return {
    email: auth.user.email ?? null,
    profile: (profile as ProfileRow | null) ?? null,
    orders: ((orders ?? []) as Omit<OrderRow, "order_items">[]).map((order) => ({ ...order, order_items: [] })),
  };
});

export const fetchOrder = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { createServerSupabase } = await import("@/lib/supabase/server");
    const supabase = createServerSupabase();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { signedIn: false, order: null as OrderRow | null };
    const { data, error } = await supabase
      .from("orders")
      .select("id, status, subtotal, freight_free, customer_name, phone, address_line, city, state, zip, created_at, order_items(id, name, unit_price, qty)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const order = (data as OrderRow | null) ?? null;
    return { signedIn: true, order: order ? { ...order, order_items: order.order_items ?? [] } : null };
  });
