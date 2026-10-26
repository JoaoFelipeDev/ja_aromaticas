import { createServerFn } from "@tanstack/react-start";
import { calculateInventorySummary, calculateRecipeCost } from "@/lib/admin/finance";
import { getPeriodBounds, isInBounds, type PeriodFilter } from "@/lib/admin/period";
import type {
  AdminOrder,
  AdminProduct,
  CompanySettings,
  Coupon,
  Expense,
  Purchase,
  RecipeLine,
  ShippingRate,
  SiteContent,
  Supply,
  Testimonial,
} from "@/lib/admin/types";
import { notifyOrderUpdated } from "@/lib/orders";
import { company as fallbackCompany } from "@/lib/site";

const productSelect =
  "id,name,note,price,old_price,badge,rating,image_path,hover_image_path,stock,min_stock,production_cost,category,scent,description,burn_hours,sort_order,active";

const orderSelect =
  "id,status,subtotal,shipping_cost,shipping_carrier,total,discount,coupon_code,freight_free,customer_name,email,cpf,phone,address_line,address_number,complement,neighborhood,city,state,zip,created_at,payment_method,tracking_code,payment_url,order_items(id,name,unit_price,unit_cost,qty)";

async function requireAdmin() {
  const { requireAdmin: check } = await import("./auth.server");
  return check();
}

export const loadAdminProducts = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("products").select(productSelect).order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminProduct[];
});

export type ProductInput = {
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
  min_stock: number;
  production_cost: number;
  category: AdminProduct["category"];
  scent: AdminProduct["scent"] | null;
  description: string;
  burn_hours: number | null;
  sort_order: number;
  active: boolean;
};

export const saveProduct = createServerFn({ method: "POST" })
  .validator((input: ProductInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("products").upsert({
      ...data,
      badge: data.badge === "Novo" || data.badge === "Mais vendido" ? data.badge : null,
    });
    if (error) throw new Error(error.message);
    return true;
  });

export const adjustProductStock = createServerFn({ method: "POST" })
  .validator((input: { id: string; qty: number; note: string }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    if (!data.note.trim()) throw new Error("Informe o motivo do ajuste.");
    const { data: product, error } = await supabase.from("products").select("id, stock").eq("id", data.id).single();
    if (error || !product) throw new Error(error?.message ?? "Produto não encontrado.");
    const next = Number(product.stock) + data.qty;
    if (next < 0) throw new Error("Estoque não pode ficar negativo.");
    const { error: updateError } = await supabase.from("products").update({ stock: next }).eq("id", data.id);
    if (updateError) throw new Error(updateError.message);
    const { error: moveError } = await supabase.from("stock_moves").insert({
      product_id: data.id,
      qty: data.qty,
      kind: "ajuste",
      ref_type: "manual",
      unit_cost: 0,
      note: data.note.trim(),
    });
    if (moveError) throw new Error(moveError.message);
    return next;
  });

export const loadSupplies = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("supplies").select("*").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as Supply[];
});

export type SupplyInput = {
  id?: string;
  name: string;
  category: Supply["category"];
  unit_type: Supply["unit_type"];
  purchase_price: number;
  package_quantity: number;
  stock_quantity: number;
  min_stock: number;
};

export const saveSupply = createServerFn({ method: "POST" })
  .validator((input: SupplyInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const payload = {
      name: data.name.trim(),
      category: data.category,
      unit_type: data.unit_type,
      purchase_price: data.purchase_price,
      package_quantity: data.package_quantity,
      stock_quantity: data.stock_quantity,
      min_stock: data.min_stock,
    };
    const query = data.id
      ? supabase.from("supplies").update(payload).eq("id", data.id)
      : supabase.from("supplies").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return true;
  });

export const loadRecipes = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("product_recipes").select("*");
  if (error) throw new Error(error.message);
  return (data ?? []) as RecipeLine[];
});

export const saveRecipe = createServerFn({ method: "POST" })
  .validator((input: { product_id: string; lines: { supply_id: string; quantity_used: number }[] }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error: delError } = await supabase.from("product_recipes").delete().eq("product_id", data.product_id);
    if (delError) throw new Error(delError.message);
    const rows = data.lines.filter((line) => line.supply_id && line.quantity_used > 0);
    if (rows.length) {
      const { error } = await supabase.from("product_recipes").insert(
        rows.map((line) => ({ product_id: data.product_id, supply_id: line.supply_id, quantity_used: line.quantity_used })),
      );
      if (error) throw new Error(error.message);
    }
    const { data: supplies } = await supabase.from("supplies").select("id, unit_cost");
    const costMap = new Map((supplies ?? []).map((row) => [row.id as string, Number(row.unit_cost)]));
    const cost = calculateRecipeCost(rows.map((line) => ({
      quantityUsed: line.quantity_used,
      unitCost: costMap.get(line.supply_id) ?? 0,
      unitType: "UN",
    })));
    await supabase.from("products").update({ production_cost: Math.round(cost * 100) / 100 }).eq("id", data.product_id);
    return cost;
  });

export const produceBatch = createServerFn({ method: "POST" })
  .validator((input: { product_id: string; qty: number }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: cost, error } = await supabase.rpc("produce_batch", { p_product_id: data.product_id, p_qty: data.qty });
    if (error) throw new Error(error.message);
    return Number(cost);
  });

export const loadPurchases = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [{ data: purchases, error }, { data: expenses, error: expenseError }] = await Promise.all([
    supabase.from("purchases").select("*, supplies(name)").order("purchased_at", { ascending: false }),
    supabase.from("expenses").select("*").order("spent_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  if (expenseError) throw new Error(expenseError.message);
  return { purchases: (purchases ?? []) as Purchase[], expenses: (expenses ?? []) as Expense[] };
});

export const recordPurchase = createServerFn({ method: "POST" })
  .validator((input: { supply_id: string; packages: number; total_cost: number; supplier: string; note: string; purchased_at: string }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("record_purchase", {
      p_supply_id: data.supply_id,
      p_packages: data.packages,
      p_total_cost: data.total_cost,
      p_supplier: data.supplier || null,
      p_note: data.note || null,
      p_purchased_at: data.purchased_at,
    });
    if (error) throw new Error(error.message);
    return true;
  });

export const recordExpense = createServerFn({ method: "POST" })
  .validator((input: { description: string; category: Expense["category"]; amount: number; spent_at: string }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("expenses").insert({
      description: data.description.trim(),
      category: data.category,
      amount: data.amount,
      spent_at: data.spent_at,
    });
    if (error) throw new Error(error.message);
    return true;
  });

export const loadAdminOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("orders").select(orderSelect).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as AdminOrder[]).map((order) => ({ ...order, order_items: order.order_items ?? [] }));
});

export const loadAdminOrder = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.from("orders").select(orderSelect).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { ...(data as AdminOrder), order_items: (data as AdminOrder).order_items ?? [] } : null;
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator((input: { id: string; status: string; tracking_code?: string }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: current, error: currentError } = await supabase.from("orders").select("status").eq("id", data.id).single();
    if (currentError || !current) throw new Error(currentError?.message ?? "Pedido não encontrado.");
    const patch: Record<string, string | null> = { status: data.status };
    if (data.status === "enviado") {
      if (!data.tracking_code?.trim()) throw new Error("Informe o código de rastreio.");
      patch["tracking_code"] = data.tracking_code.trim();
    }
    const { error } = await supabase.from("orders").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.status === "enviado") {
      await notifyOrderUpdated(data.id, current.status as string);
    }
    return true;
  });

export const loadCoupons = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Coupon[];
});

export type CouponInput = {
  id?: string;
  code: string;
  kind: Coupon["kind"];
  value: number;
  min_subtotal: number;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  active: boolean;
};

export const saveCoupon = createServerFn({ method: "POST" })
  .validator((input: CouponInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const payload = {
      code: data.code.trim().toUpperCase(),
      kind: data.kind,
      value: data.value,
      min_subtotal: data.min_subtotal,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      max_uses: data.max_uses,
      active: data.active,
    };
    const query = data.id
      ? supabase.from("coupons").update(payload).eq("id", data.id)
      : supabase.from("coupons").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return true;
  });

export const loadAdminContent = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [{ data: contents, error }, { data: testimonials, error: testError }] = await Promise.all([
    supabase.from("site_content").select("*").order("id"),
    supabase.from("testimonials").select("*").order("sort_order"),
  ]);
  if (error) throw new Error(error.message);
  if (testError) throw new Error(testError.message);
  return { contents: (contents ?? []) as SiteContent[], testimonials: (testimonials ?? []) as Testimonial[] };
});

export const saveContent = createServerFn({ method: "POST" })
  .validator((input: SiteContent) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("site_content").upsert(data);
    if (error) throw new Error(error.message);
    return true;
  });

export const saveTestimonial = createServerFn({ method: "POST" })
  .validator((input: { id?: string; name: string; city: string; text: string; active: boolean; sort_order: number }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const payload = { name: data.name.trim(), city: data.city.trim(), text: data.text.trim(), active: data.active, sort_order: data.sort_order };
    const query = data.id
      ? supabase.from("testimonials").update(payload).eq("id", data.id)
      : supabase.from("testimonials").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteTestimonial = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("testimonials").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export const loadAdminConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [{ data: settings }, { data: rates, error }] = await Promise.all([
    supabase.from("site_settings").select("key, value"),
    supabase.from("shipping_rates").select("state, cost, days_min, days_max").order("state"),
  ]);
  if (error) throw new Error(error.message);
  const map = new Map((settings ?? []).map((row) => [row.key as string, row.value]));
  const companyRaw = (map.get("company") ?? {}) as Partial<CompanySettings>;
  return {
    company: { ...fallbackCompany, ...companyRaw },
    announcement: typeof map.get("announcement") === "string" ? (map.get("announcement") as string) : "Frete grátis acima de R$ 299 • Parcele em até 6x",
    freeShippingFrom: Number(map.get("free_shipping_from") ?? 299),
    mpFeePercent: Number(map.get("mp_fee_percent") ?? 4),
    hero: (map.get("hero") ?? { title: "A arte de perfumar momentos", subtitle: "Velas de perfumaria artesanal, envoltas em ouro e afeto." }) as { title: string; subtitle: string },
    rates: (rates ?? []) as ShippingRate[],
  };
});

export const saveAdminConfig = createServerFn({ method: "POST" })
  .validator((input: {
    company: CompanySettings;
    announcement: string;
    freeShippingFrom: number;
    mpFeePercent: number;
    hero: { title: string; subtitle: string };
    rates: ShippingRate[];
  }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("site_settings").upsert([
      { key: "company", value: data.company },
      { key: "announcement", value: data.announcement },
      { key: "free_shipping_from", value: data.freeShippingFrom },
      { key: "mp_fee_percent", value: data.mpFeePercent },
      { key: "hero", value: data.hero },
    ]);
    if (error) throw new Error(error.message);
    for (const rate of data.rates) {
      const { error: rateError } = await supabase
        .from("shipping_rates")
        .update({ cost: rate.cost, days_min: rate.days_min, days_max: rate.days_max })
        .eq("state", rate.state);
      if (rateError) throw new Error(rateError.message);
    }
    return true;
  });

export const loadDashboard = createServerFn({ method: "POST" })
  .validator((input: PeriodFilter) => input)
  .handler(async ({ data: filter }) => {
    const { supabase } = await requireAdmin();
    const bounds = getPeriodBounds(filter);
    const [
      { data: orders, error: orderError },
      { data: products },
      { data: supplies },
      { data: purchases },
      { data: expenses },
      { data: settings },
    ] = await Promise.all([
      supabase.from("orders").select("id,status,total,created_at,order_items(qty,unit_cost)").neq("status", "cancelado"),
      supabase.from("products").select("id,name,stock,min_stock,price,production_cost"),
      supabase.from("supplies").select("id,name,stock_quantity,min_stock,unit_cost"),
      supabase.from("purchases").select("total_cost,purchased_at"),
      supabase.from("expenses").select("amount,spent_at"),
      supabase.from("site_settings").select("key, value").eq("key", "mp_fee_percent"),
    ]);
    if (orderError) throw new Error(orderError.message);

    const paid = (orders ?? []).filter((order) => {
      const status = order.status as string;
      return ["pago", "em_separacao", "enviado", "entregue"].includes(status) && isInBounds(order.created_at as string, bounds);
    });
    const revenue = paid.reduce((sum, order) => sum + Number(order.total), 0);
    const cogs = paid.reduce((sum, order) => {
      const items = (order.order_items as { qty: number; unit_cost: number }[] | null) ?? [];
      return sum + items.reduce((line, item) => line + Number(item.unit_cost) * item.qty, 0);
    }, 0);
    const feePercent = Number((settings?.[0]?.value as number | undefined) ?? 4);
    const fees = revenue * (feePercent / 100);
    const purchaseTotal = (purchases ?? [])
      .filter((row) => isInBounds(`${row.purchased_at}T12:00:00`, bounds))
      .reduce((sum, row) => sum + Number(row.total_cost), 0);
    const expenseTotal = (expenses ?? [])
      .filter((row) => isInBounds(`${row.spent_at}T12:00:00`, bounds))
      .reduce((sum, row) => sum + Number(row.amount), 0);
    const inventory = calculateInventorySummary([
      ...((products ?? []).map((row) => ({ stock: Number(row.stock), cost: Number(row.production_cost), price: Number(row.price) }))),
      ...((supplies ?? []).map((row) => ({ stock: Number(row.stock_quantity), cost: Number(row.unit_cost), price: Number(row.unit_cost) }))),
    ]);

    return {
      orders: paid.length,
      revenue,
      cogs,
      fees,
      gross: revenue - cogs - fees,
      spend: purchaseTotal + expenseTotal,
      net: revenue - cogs - fees - purchaseTotal - expenseTotal,
      ticket: paid.length ? revenue / paid.length : 0,
      inventory,
      lowProducts: (products ?? []).filter((row) => Number(row.stock) <= Number(row.min_stock)).map((row) => ({ id: row.id as string, name: row.name as string, stock: Number(row.stock) })),
      lowSupplies: (supplies ?? []).filter((row) => Number(row.stock_quantity) <= Number(row.min_stock)).map((row) => ({ id: row.id as string, name: row.name as string, stock: Number(row.stock_quantity) })),
      waiting: (orders ?? []).filter((order) => order.status === "pago").length,
    };
  });
