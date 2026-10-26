import { createServerFn } from "@tanstack/react-start";
import { supabaseUrl } from "@/lib/env";
import type { Product } from "@/data/mock";

export type ProductRow = {
  id: string;
  name: string;
  note: string;
  price: number;
  old_price: number | null;
  badge: string | null;
  rating: number;
  image_path: string;
  hover_image_path: string;
  stock: number;
  category: Product["category"];
  scent: Product["scent"] | null;
  description: string;
  burn_hours: number | null;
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
  shipping_cost: number;
  shipping_carrier: string | null;
  total: number;
  freight_free: boolean;
  customer_name: string;
  email: string | null;
  phone: string;
  address_line: string;
  address_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  zip: string;
  created_at: string;
  payment_url: string | null;
  payment_method: string | null;
  pix_qr: string | null;
  pix_copy: string | null;
  tracking_code: string | null;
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
  const scent = row.scent ?? undefined;
  return {
    id: row.id,
    name: row.name,
    note: row.note,
    price: row.price,
    rating: row.rating,
    image: productImageUrl(row.image_path),
    hoverImage: productImageUrl(row.hover_image_path),
    stock: row.stock ?? 0,
    category: row.category,
    description: row.description,
    ...(row.old_price != null ? { oldPrice: row.old_price } : {}),
    ...(badge ? { badge } : {}),
    ...(scent ? { scent } : {}),
    ...(row.burn_hours != null ? { burnHours: row.burn_hours } : {}),
  };
}

const productColumns =
  "id,name,note,price,old_price,badge,rating,image_path,hover_image_path,stock,category,scent,description,burn_hours";

const orderColumns =
  "id, status, subtotal, shipping_cost, shipping_carrier, total, freight_free, customer_name, email, phone, address_line, address_number, complement, neighborhood, city, state, zip, created_at, payment_url, payment_method, pix_qr, pix_copy, tracking_code";

async function loadProducts() {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("products")
    .select(productColumns)
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(error.message);
  return ((data ?? []) as ProductRow[]).map(toProduct);
}

export const fetchProducts = createServerFn({ method: "GET" }).handler(loadProducts);

export const fetchProduct = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const products = await loadProducts();
    return products.find((product) => product.id === id) ?? null;
  });

export const fetchAccount = createServerFn({ method: "GET" }).handler(async () => {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { email: null as string | null, profile: null as ProfileRow | null, orders: [] as OrderRow[] };

  const [{ data: profile }, { data: orders, error }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", auth.user.id).maybeSingle(),
    supabase.from("orders").select(orderColumns).order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  return {
    email: auth.user.email ?? null,
    profile: (profile as ProfileRow | null) ?? null,
    orders: ((orders ?? []) as Omit<OrderRow, "order_items">[]).map((order) => ({ ...order, order_items: [] })),
  };
});

function mapOrder(data: OrderRow | null) {
  return data ? { ...data, order_items: data.order_items ?? [] } : null;
}

export const fetchOrder = createServerFn({ method: "GET" })
  .validator((input: { id: string; token?: string }) => input)
  .handler(async ({ data }) => {
    const { createServerSupabase } = await import("@/lib/supabase/server");
    const supabase = createServerSupabase();
    const { data: auth } = await supabase.auth.getUser();
    const select = `${orderColumns}, order_items(id, name, unit_price, qty)`;
    if (auth.user) {
      const { data: row, error } = await supabase.from("orders").select(select).eq("id", data.id).maybeSingle();
      if (error) throw new Error(error.message);
      return { signedIn: true, guest: false, order: mapOrder((row as OrderRow | null) ?? null) };
    }
    const token = data.token?.trim();
    if (!token) return { signedIn: false, guest: false, order: null as OrderRow | null };
    const { createAdminSupabase } = await import("@/lib/supabase/admin");
    const admin = createAdminSupabase();
    if (!admin) return { signedIn: false, guest: false, order: null as OrderRow | null };
    const { data: row, error } = await admin.from("orders").select(select).eq("id", data.id).eq("access_token", token).maybeSingle();
    if (error) throw new Error(error.message);
    return { signedIn: false, guest: true, order: mapOrder((row as OrderRow | null) ?? null) };
  });
