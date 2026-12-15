import { createServerFn } from "@tanstack/react-start";
import { calculateInventorySummary, calculateRecipeCost } from "@/lib/admin/finance";
import { getPeriodBounds, isInBounds, type PeriodFilter } from "@/lib/admin/period";
import { slugifyFinanceName } from "@/lib/admin/finance-ledger";
import type {
  AdminOrder,
  AdminProduct,
  CompanySettings,
  Coupon,
  Expense,
  FinancialAccount,
  FinancialAccountKind,
  FinancialCategory,
  FinancialEntry,
  FinancialEntryType,
  Purchase,
  RecipeLine,
  SiteContent,
  Supply,
  SupplyCategory,
  SupplyUnit,
  Quote,
  Testimonial,
} from "@/lib/admin/types";
import {
  convertQuoteError,
  quoteStockGaps,
  quoteTotals,
  usableQuoteItems,
  type QuoteItemInput,
  type QuoteSendChannel,
} from "@/lib/admin/quote";
import { sendOrderReceived, sendQuoteSent } from "@/lib/email";
import { createCheckoutPreference } from "@/lib/mercadopago";
import { notifyOrderUpdated } from "@/lib/orders";
import {
  digitsOnly,
  formatWhatsAppDisplay,
  isValidEmail,
  toWhatsAppPhone,
} from "@/lib/brazil";
import { parseCampaigns, type CampaignSlide } from "@/lib/campaigns";
import {
  parseLinksPage,
  validateLinksPage,
  type LinksPageConfig,
} from "@/lib/links-page";
import { isManualPaymentMethod } from "@/lib/admin/manual-payment";
import { roundMoney } from "@/lib/admin/money";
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
    const { data: product, error } = await supabase
      .from("products")
      .select("id, stock")
      .eq("id", data.id)
      .single();
    if (error || !product) throw new Error(error?.message ?? "Produto não encontrado.");
    const next = Number(product.stock) + data.qty;
    if (next < 0) throw new Error("Estoque não pode ficar negativo.");
    const { error: updateError } = await supabase
      .from("products")
      .update({ stock: next })
      .eq("id", data.id);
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

export const loadSupplyCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [{ data: categories, error: categoryError }, { data: units, error: unitError }] =
    await Promise.all([
      supabase.from("supply_categories").select("*").order("sort_order").order("name"),
      supabase.from("supply_units").select("*").order("sort_order").order("code"),
    ]);
  if (categoryError) throw new Error(categoryError.message);
  if (unitError) throw new Error(unitError.message);
  return {
    categories: (categories ?? []) as SupplyCategory[],
    units: (units ?? []) as SupplyUnit[],
  };
});

export type SupplyCategoryInput = {
  id?: string;
  name: string;
};

export const saveSupplyCategory = createServerFn({ method: "POST" })
  .validator((input: SupplyCategoryInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const name = data.name.trim();
    if (!name) throw new Error("Informe o nome da categoria.");
    if (data.id) {
      const { data: row, error } = await supabase
        .from("supply_categories")
        .update({ name })
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return row as SupplyCategory;
    }
    const { count } = await supabase
      .from("supply_categories")
      .select("id", { count: "exact", head: true });
    const payload = {
      name,
      slug: slugifyFinanceName(name),
      sort_order: ((count ?? 0) + 1) * 10,
    };
    const { data: row, error } = await supabase
      .from("supply_categories")
      .insert(payload)
      .select("*")
      .single();
    if (error?.code === "23505") {
      const { data: retry, error: retryError } = await supabase
        .from("supply_categories")
        .insert({ ...payload, slug: `${payload.slug}_${Date.now().toString(36).slice(-4)}` })
        .select("*")
        .single();
      if (retryError) throw new Error(retryError.message);
      return retry as SupplyCategory;
    }
    if (error) throw new Error(error.message);
    return row as SupplyCategory;
  });

export const deleteSupplyCategory = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data: category, error: loadError } = await supabase
      .from("supply_categories")
      .select("slug")
      .eq("id", id)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!category) throw new Error("Categoria não encontrada.");
    const { count, error: countError } = await supabase
      .from("supplies")
      .select("id", { count: "exact", head: true })
      .eq("category", category.slug);
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) > 0) {
      throw new Error(
        "Essa categoria ainda tem insumo. Mude o insumo de categoria antes de apagar.",
      );
    }
    const { error } = await supabase.from("supply_categories").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export type SupplyUnitInput = {
  id?: string;
  code: string;
};

export const saveSupplyUnit = createServerFn({ method: "POST" })
  .validator((input: SupplyUnitInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const code = data.code.trim().toUpperCase();
    if (!code) throw new Error("Informe a unidade (G, ML, UN…).");
    if (!/^[A-Z0-9]{1,12}$/.test(code)) {
      throw new Error("Unidade só pode ter letras e números, até 12 caracteres.");
    }
    if (data.id) {
      const { data: row, error } = await supabase
        .from("supply_units")
        .update({ code })
        .eq("id", data.id)
        .select("*")
        .single();
      if (error?.code === "23505") throw new Error("Essa unidade já existe.");
      if (error) throw new Error(error.message);
      return row as SupplyUnit;
    }
    const { count } = await supabase
      .from("supply_units")
      .select("id", { count: "exact", head: true });
    const { data: row, error } = await supabase
      .from("supply_units")
      .insert({ code, sort_order: ((count ?? 0) + 1) * 10 })
      .select("*")
      .single();
    if (error?.code === "23505") throw new Error("Essa unidade já existe.");
    if (error) throw new Error(error.message);
    return row as SupplyUnit;
  });

export const deleteSupplyUnit = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data: unit, error: loadError } = await supabase
      .from("supply_units")
      .select("code")
      .eq("id", id)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!unit) throw new Error("Unidade não encontrada.");
    const { count, error: countError } = await supabase
      .from("supplies")
      .select("id", { count: "exact", head: true })
      .eq("unit_type", unit.code);
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) > 0) {
      throw new Error("Essa unidade ainda tem insumo. Mude a unidade do insumo antes de apagar.");
    }
    const { error } = await supabase.from("supply_units").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export type SupplyInput = {
  id?: string;
  name: string;
  category: string;
  unit_type: string;
  purchase_price: number;
  package_quantity: number;
  stock_quantity: number;
  min_stock: number;
};

export const saveSupply = createServerFn({ method: "POST" })
  .validator((input: SupplyInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    if (!data.category) throw new Error("Escolha a categoria.");
    if (!data.unit_type) throw new Error("Escolha a unidade.");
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
    if (error?.message.includes("supplies_category_fkey")) {
      throw new Error("Escolha uma categoria cadastrada.");
    }
    if (error?.message.includes("supplies_unit_type_fkey")) {
      throw new Error("Escolha uma unidade cadastrada.");
    }
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteSupply = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { count, error: purchaseError } = await supabase
      .from("purchases")
      .select("id", { count: "exact", head: true })
      .eq("supply_id", id);
    if (purchaseError) throw new Error(purchaseError.message);
    if ((count ?? 0) > 0) {
      throw new Error("Esse insumo já tem compra lançada. Edite o nome se cadastrou errado.");
    }
    const { error: recipeError } = await supabase
      .from("product_recipes")
      .delete()
      .eq("supply_id", id);
    if (recipeError) throw new Error(recipeError.message);
    const { error } = await supabase.from("supplies").delete().eq("id", id);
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
  .validator(
    (input: { product_id: string; lines: { supply_id: string; quantity_used: number }[] }) => input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error: delError } = await supabase
      .from("product_recipes")
      .delete()
      .eq("product_id", data.product_id);
    if (delError) throw new Error(delError.message);
    const rows = data.lines.filter((line) => line.supply_id && line.quantity_used > 0);
    if (rows.length) {
      const { error } = await supabase.from("product_recipes").insert(
        rows.map((line) => ({
          product_id: data.product_id,
          supply_id: line.supply_id,
          quantity_used: line.quantity_used,
        })),
      );
      if (error) throw new Error(error.message);
    }
    const { data: supplies } = await supabase.from("supplies").select("id, unit_cost");
    const costMap = new Map(
      (supplies ?? []).map((row) => [row.id as string, Number(row.unit_cost)]),
    );
    const cost = calculateRecipeCost(
      rows.map((line) => ({
        quantityUsed: line.quantity_used,
        unitCost: costMap.get(line.supply_id) ?? 0,
        unitType: "UN",
      })),
    );
    await supabase
      .from("products")
      .update({ production_cost: Math.round(cost * 100) / 100 })
      .eq("id", data.product_id);
    return cost;
  });

export const produceBatch = createServerFn({ method: "POST" })
  .validator((input: { product_id: string; qty: number }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: cost, error } = await supabase.rpc("produce_batch", {
      p_product_id: data.product_id,
      p_qty: data.qty,
    });
    if (error) throw new Error(error.message);
    return Number(cost);
  });

export const loadPurchases = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [{ data: purchases, error }, { data: expenses, error: expenseError }] = await Promise.all([
    supabase
      .from("purchases")
      .select("*, supplies(name)")
      .order("purchased_at", { ascending: false }),
    supabase.from("expenses").select("*").order("spent_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  if (expenseError) throw new Error(expenseError.message);
  return { purchases: (purchases ?? []) as Purchase[], expenses: (expenses ?? []) as Expense[] };
});

export const recordPurchase = createServerFn({ method: "POST" })
  .validator(
    (input: {
      supply_id: string;
      packages: number;
      total_cost: number;
      supplier: string;
      note: string;
      purchased_at: string;
    }) => input,
  )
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

export const deletePurchase = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("delete_purchase", { p_purchase_id: id });
    if (error) {
      const text = error.message.toLowerCase();
      if (text.includes("insumo já usado")) {
        throw new Error("Esse insumo já saiu do estoque. Não dá para apagar a compra.");
      }
      if (text.includes("compra não encontrada")) {
        throw new Error("Compra não encontrada.");
      }
      throw new Error(error.message);
    }
    return true;
  });

export const recordExpense = createServerFn({ method: "POST" })
  .validator(
    (input: {
      description: string;
      category: Expense["category"];
      amount: number;
      spent_at: string;
    }) => input,
  )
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

export const updateExpense = createServerFn({ method: "POST" })
  .validator(
    (input: {
      id: string;
      description: string;
      category: Expense["category"];
      amount: number;
      spent_at: string;
    }) => input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase
      .from("expenses")
      .update({
        description: data.description.trim(),
        category: data.category,
        amount: data.amount,
        spent_at: data.spent_at,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteExpense = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export const loadAdminOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select(orderSelect)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as AdminOrder[]).map((order) => ({
    ...order,
    order_items: order.order_items ?? [],
  }));
});

export const loadAdminOrder = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("orders")
      .select(orderSelect)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data
      ? { ...(data as AdminOrder), order_items: (data as AdminOrder).order_items ?? [] }
      : null;
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator(
    (input: { id: string; status: string; tracking_code?: string; payment_method?: string }) =>
      input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: current, error: currentError } = await supabase
      .from("orders")
      .select("status, payment_method")
      .eq("id", data.id)
      .single();
    if (currentError || !current)
      throw new Error(currentError?.message ?? "Pedido não encontrado.");
    const patch: Record<string, string | null> = { status: data.status };
    if (data.status === "enviado") {
      if (!data.tracking_code?.trim()) throw new Error("Informe o código de rastreio.");
      patch["tracking_code"] = data.tracking_code.trim();
    }
    if (data.status === "pago" && !current.payment_method) {
      if (!data.payment_method || !isManualPaymentMethod(data.payment_method)) {
        throw new Error("Escolha onde caiu o pagamento (Caixa ou Banco) antes de marcar pago.");
      }
      patch["payment_method"] = data.payment_method;
    }
    const { error } = await supabase.from("orders").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.status === "enviado") {
      await notifyOrderUpdated(data.id, current.status as string);
    }
    return true;
  });

export type AdminOrderItemInput = {
  product_id?: string | null;
  name: string;
  unit_price: number;
  qty: number;
};

export type AdminOrderInput = {
  customer_name: string;
  phone?: string;
  email?: string;
  payment_method: string;
  shipping_cost?: number;
  items: AdminOrderItemInput[];
};

export const createAdminOrder = createServerFn({ method: "POST" })
  .validator((input: AdminOrderInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const name = data.customer_name.trim();
    if (!name) throw new Error("Informe o nome da cliente.");
    if (!isManualPaymentMethod(data.payment_method)) {
      throw new Error("Escolha como a cliente pagou (Pix, dinheiro ou transferência).");
    }
    const items = data.items
      .map((item) => ({
        product_id: item.product_id?.trim() || null,
        name: item.name.trim(),
        unit_price: Math.max(0, Math.round(item.unit_price)),
        qty: Math.max(1, Math.round(item.qty)),
      }))
      .filter((item) => item.name && item.qty > 0);
    if (!items.length) throw new Error("Inclua ao menos um item.");
    const email = data.email?.trim() ? data.email.trim().toLowerCase() : "";
    if (email && !isValidEmail(email)) throw new Error("E-mail inválido.");
    const { data: orderId, error } = await supabase.rpc("create_admin_order", {
      p_customer_name: name,
      p_phone: data.phone?.trim() ?? "",
      p_email: email,
      p_payment_method: data.payment_method,
      p_shipping_cost: Math.max(0, Math.round(data.shipping_cost ?? 0)),
      p_items: items,
    });
    if (error || typeof orderId !== "string") {
      const raw = error?.message ?? "Não criou o pedido.";
      if (raw.includes("informe o nome")) throw new Error("Informe o nome da cliente.");
      if (raw.includes("como a cliente pagou")) {
        throw new Error("Escolha como a cliente pagou (Pix, dinheiro ou transferência).");
      }
      if (raw.includes("ao menos um item") || raw.includes("item inválido")) {
        throw new Error("Inclua ao menos um item com nome e quantidade.");
      }
      if (raw.includes("produto indisponível")) throw new Error(raw);
      throw new Error(raw);
    }
    return orderId;
  });

export const loadCoupons = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .order("created_at", { ascending: false });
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
  return {
    contents: (contents ?? []) as SiteContent[],
    testimonials: (testimonials ?? []) as Testimonial[],
  };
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
  .validator(
    (input: {
      id?: string;
      name: string;
      city: string;
      text: string;
      active: boolean;
      sort_order: number;
    }) => input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const payload = {
      name: data.name.trim(),
      city: data.city.trim(),
      text: data.text.trim(),
      active: data.active,
      sort_order: data.sort_order,
    };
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
  const { data: settings, error } = await supabase.from("site_settings").select("key, value");
  if (error) throw new Error(error.message);
  const map = new Map((settings ?? []).map((row) => [row.key as string, row.value]));
  const companyRaw = (map.get("company") ?? {}) as Partial<CompanySettings>;
  const companyMerged = { ...fallbackCompany, ...companyRaw };
  const whatsapp =
    toWhatsAppPhone(companyMerged.whatsapp) ?? companyMerged.whatsapp;
  return {
    company: {
      ...companyMerged,
      whatsapp,
      whatsappDisplay: formatWhatsAppDisplay(whatsapp),
    },
    announcement:
      typeof map.get("announcement") === "string"
        ? (map.get("announcement") as string)
        : "Frete grátis acima de R$ 299 • Parcele em até 6x",
    freeShippingFrom: Number(map.get("free_shipping_from") ?? 299),
    mpFeePercent: Number(map.get("mp_fee_percent") ?? 4),
    hero: (map.get("hero") ?? {
      title: "A arte de perfumar momentos",
      subtitle: "Velas de perfumaria artesanal, envoltas em ouro e afeto.",
    }) as { title: string; subtitle: string },
    campaigns: parseCampaigns(map.get("campaigns")),
    linksPage: parseLinksPage(map.get("links_page")),
    ...(await loadPaymentSecretStatus(supabase)),
  };
});

export const loadAdminLinksPage = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", ["links_page", "company"]);
  if (error) throw new Error(error.message);
  const map = new Map((data ?? []).map((row) => [row.key as string, row.value]));
  const companyRaw = (map.get("company") ?? {}) as Partial<CompanySettings>;
  const companyMerged = { ...fallbackCompany, ...companyRaw };
  const whatsapp =
    toWhatsAppPhone(companyMerged.whatsapp) ?? companyMerged.whatsapp;
  return {
    linksPage: parseLinksPage(map.get("links_page")),
    company: {
      whatsapp,
      instagram: companyMerged.instagram,
      whatsappDisplay: formatWhatsAppDisplay(whatsapp),
    },
  };
});

export const saveAdminLinksPage = createServerFn({ method: "POST" })
  .validator((input: LinksPageConfig) => input)
  .handler(async ({ data }) => {
    const checked = validateLinksPage(data);
    if (!checked.ok) throw new Error(checked.errors.join(" "));
    const { supabase } = await requireAdmin();
    const { error } = await supabase
      .from("site_settings")
      .upsert([{ key: "links_page", value: checked.value }]);
    if (error) throw new Error(error.message);
    return checked.value;
  });

async function loadPaymentSecretStatus(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
) {
  const { data } = await supabase.from("payment_secrets").select("key, value");
  const map = new Map((data ?? []).map((row) => [row.key as string, String(row.value ?? "")]));
  return {
    mercadoPago: {
      mode: map.get("mp_mode") === "test" ? ("test" as const) : ("prod" as const),
      testTokenSet: Boolean(map.get("mp_access_token_test")?.trim()),
      prodTokenSet: Boolean(map.get("mp_access_token_prod")?.trim()),
    },
    melhorEnvio: {
      mode: map.get("me_mode") === "sandbox" ? ("sandbox" as const) : ("prod" as const),
      sandboxTokenSet: Boolean(map.get("me_access_token_sandbox")?.trim()),
      prodTokenSet: Boolean(map.get("me_access_token_prod")?.trim()),
    },
  };
}

export const saveAdminConfig = createServerFn({ method: "POST" })
  .validator(
    (input: {
      company: CompanySettings;
      announcement: string;
      freeShippingFrom: number;
      mpFeePercent: number;
      hero: { title: string; subtitle: string };
      campaigns: CampaignSlide[];
      mercadoPago: {
        mode: "test" | "prod";
        accessTokenTest: string;
        accessTokenProd: string;
      };
      melhorEnvio: {
        mode: "sandbox" | "prod";
        accessTokenSandbox: string;
        accessTokenProd: string;
      };
    }) => input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const whatsapp = toWhatsAppPhone(data.company.whatsapp);
    if (!whatsapp) {
      throw new Error(
        "WhatsApp inválido. Use DDD + número (10 ou 11 dígitos) ou com DDI 55 (12 ou 13 dígitos).",
      );
    }
    const company = {
      ...data.company,
      whatsapp,
      // Derivado do número salvo — evita telefone de exibição desatualizado.
      whatsappDisplay: formatWhatsAppDisplay(whatsapp),
    };
    const { error } = await supabase.from("site_settings").upsert([
      { key: "company", value: company },
      { key: "announcement", value: data.announcement },
      { key: "free_shipping_from", value: data.freeShippingFrom },
      { key: "mp_fee_percent", value: data.mpFeePercent },
      { key: "hero", value: data.hero },
      { key: "campaigns", value: parseCampaigns(data.campaigns) },
    ]);
    if (error) throw new Error(error.message);
    const secrets: { key: string; value: string; updated_at: string }[] = [
      { key: "mp_mode", value: data.mercadoPago.mode, updated_at: new Date().toISOString() },
      { key: "me_mode", value: data.melhorEnvio.mode, updated_at: new Date().toISOString() },
    ];
    if (data.mercadoPago.accessTokenTest.trim()) {
      secrets.push({
        key: "mp_access_token_test",
        value: data.mercadoPago.accessTokenTest.trim(),
        updated_at: new Date().toISOString(),
      });
    }
    if (data.mercadoPago.accessTokenProd.trim()) {
      secrets.push({
        key: "mp_access_token_prod",
        value: data.mercadoPago.accessTokenProd.trim(),
        updated_at: new Date().toISOString(),
      });
    }
    if (data.melhorEnvio.accessTokenSandbox.trim()) {
      secrets.push({
        key: "me_access_token_sandbox",
        value: data.melhorEnvio.accessTokenSandbox.trim(),
        updated_at: new Date().toISOString(),
      });
    }
    if (data.melhorEnvio.accessTokenProd.trim()) {
      secrets.push({
        key: "me_access_token_prod",
        value: data.melhorEnvio.accessTokenProd.trim(),
        updated_at: new Date().toISOString(),
      });
    }
    const { error: secretError } = await supabase.from("payment_secrets").upsert(secrets);
    if (secretError) throw new Error(secretError.message);
    return true;
  });

/** Cotação de teste com o token salvo — ajuda a validar Melhor Envio sem abrir o checkout. */
export const testMelhorEnvio = createServerFn({ method: "POST" })
  .validator((input: { toCep?: string; mode?: "sandbox" | "prod" } = {}) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const mode = data.mode === "sandbox" ? ("sandbox" as const) : ("prod" as const);
    // Grava o modo escolhido na tela para o checkout usar o mesmo.
    await supabase.from("payment_secrets").upsert({
      key: "me_mode",
      value: mode,
      updated_at: new Date().toISOString(),
    });
    const { calculateMelhorEnvioDetailed, resolveOriginCep } = await import("@/lib/melhor-envio");
    const fromCep = await resolveOriginCep();
    const toCep = digitsOnly(data.toCep || "01310100");
    const result = await calculateMelhorEnvioDetailed({
      fromCep,
      toCep,
      subtotal: 120,
      products: [{ id: "teste-vela", qty: 1, price: 89.9, category: "velas" }],
      mode,
    });
    if (!result.ok) {
      return {
        ok: false as const,
        mode: result.mode,
        tokenSet: result.tokenSet,
        fromCep,
        toCep,
        status: result.status ?? null,
        error: result.error,
        quotes: [] as { id: string; name: string; cost: number; daysMin: number }[],
      };
    }
    return {
      ok: true as const,
      mode: result.mode,
      tokenSet: true,
      fromCep,
      toCep,
      status: 200,
      error: null as string | null,
      quotes: result.quotes.slice(0, 6).map((q) => ({
        id: String(q.id),
        name: q.name,
        cost: q.cost,
        daysMin: q.daysMin,
      })),
    };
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
      supabase
        .from("orders")
        .select("id,status,total,created_at,order_items(qty,unit_cost)")
        .neq("status", "cancelado"),
      supabase.from("products").select("id,name,stock,min_stock,price,production_cost"),
      supabase.from("supplies").select("id,name,stock_quantity,min_stock,unit_cost"),
      supabase.from("purchases").select("total_cost,purchased_at"),
      supabase.from("expenses").select("amount,spent_at"),
      supabase.from("site_settings").select("key, value").eq("key", "mp_fee_percent"),
    ]);
    if (orderError) throw new Error(orderError.message);

    const paid = (orders ?? []).filter((order) => {
      const status = order.status as string;
      return (
        ["pago", "em_separacao", "enviado", "entregue"].includes(status) &&
        isInBounds(order.created_at as string, bounds)
      );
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
      ...(products ?? []).map((row) => ({
        stock: Number(row.stock),
        cost: Number(row.production_cost),
        price: Number(row.price),
      })),
      ...(supplies ?? []).map((row) => ({
        stock: Number(row.stock_quantity),
        cost: Number(row.unit_cost),
        price: Number(row.unit_cost),
      })),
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
      lowProducts: (products ?? [])
        .filter((row) => Number(row.stock) <= Number(row.min_stock))
        .map((row) => ({
          id: row.id as string,
          name: row.name as string,
          stock: Number(row.stock),
        })),
      lowSupplies: (supplies ?? [])
        .filter((row) => Number(row.stock_quantity) <= Number(row.min_stock))
        .map((row) => ({
          id: row.id as string,
          name: row.name as string,
          stock: Number(row.stock_quantity),
        })),
      waiting: (orders ?? []).filter((order) => order.status === "pago").length,
    };
  });

const quoteSelect = "*, quote_items(*)";

export type QuoteInput = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  cnpj: string;
  address_line: string;
  address_number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  zip: string;
  note: string;
  shipping_cost: number;
  shipping_carrier: string | null;
  discount: number;
  valid_until: string | null;
  items: QuoteItemInput[];
};

export const loadQuotes = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("quotes")
    .select(quoteSelect)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Quote[]).map((quote) => ({
    ...quote,
    quote_items: quote.quote_items ?? [],
  }));
});

export const loadQuote = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const [
      { data, error },
      { data: products, error: productError },
      { data: supplies, error: supplyError },
      { data: units, error: unitError },
    ] = await Promise.all([
      supabase.from("quotes").select(quoteSelect).eq("id", id).maybeSingle(),
      supabase.from("products").select(productSelect).order("sort_order"),
      supabase.from("supplies").select("*").order("name"),
      supabase.from("supply_units").select("*").order("sort_order").order("code"),
    ]);
    if (error) throw new Error(error.message);
    if (productError) throw new Error(productError.message);
    if (supplyError) throw new Error(supplyError.message);
    if (unitError) throw new Error(unitError.message);
    return {
      quote: data ? { ...(data as Quote), quote_items: (data as Quote).quote_items ?? [] } : null,
      products: (products ?? []) as AdminProduct[],
      supplies: (supplies ?? []) as Supply[],
      units: (units ?? []) as SupplyUnit[],
    };
  });

export const createQuote = createServerFn({ method: "POST" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + 15);
  const { data, error } = await supabase
    .from("quotes")
    .insert({
      company_name: "",
      valid_until: validUntil.toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Não criou o orçamento.");
  return data.id as string;
});

export const saveQuote = createServerFn({ method: "POST" })
  .validator((input: QuoteInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: current, error: currentError } = await supabase
      .from("quotes")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (currentError || !current)
      throw new Error(currentError?.message ?? "Orçamento não encontrado.");
    if (current.status === "convertido" || current.status === "recusado") {
      throw new Error("Este orçamento não pode mais ser editado.");
    }
    const items = usableQuoteItems(data.items);
    const totals = quoteTotals(items, data.shipping_cost, data.discount);
    const { error } = await supabase
      .from("quotes")
      .update({
        company_name: data.company_name.trim(),
        contact_name: data.contact_name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: digitsOnly(data.phone),
        cnpj: digitsOnly(data.cnpj),
        address_line: data.address_line.trim(),
        address_number: data.address_number.trim(),
        complement: data.complement.trim() || null,
        neighborhood: data.neighborhood.trim(),
        city: data.city.trim(),
        state: data.state.trim().toUpperCase(),
        zip: digitsOnly(data.zip),
        note: data.note.trim() || null,
        shipping_cost: Math.max(0, roundMoney(data.shipping_cost)),
        shipping_carrier: data.shipping_carrier,
        discount: Math.max(0, roundMoney(data.discount)),
        valid_until: data.valid_until,
        subtotal: totals.subtotal,
        total: totals.total,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    const { error: clearError } = await supabase
      .from("quote_items")
      .delete()
      .eq("quote_id", data.id);
    if (clearError) throw new Error(clearError.message);
    if (items.length) {
      const { error: itemError } = await supabase.from("quote_items").insert(
        items.map((item, index) => ({
          quote_id: data.id,
          product_id: item.product_id,
          name: item.name,
          unit_price: item.unit_price,
          qty: item.qty,
          sort_order: index,
        })),
      );
      if (itemError) throw new Error(itemError.message);
    }
    return true;
  });

export const setQuoteStatus = createServerFn({ method: "POST" })
  .validator((input: { id: string; status: Quote["status"]; channel?: QuoteSendChannel }) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const { data: quote, error } = await supabase
      .from("quotes")
      .select(quoteSelect)
      .eq("id", data.id)
      .single();
    if (error || !quote) throw new Error(error?.message ?? "Orçamento não encontrado.");
    const current = quote as Quote;
    if (current.status === "convertido") throw new Error("Orçamento já virou pedido.");
    if (data.status === "enviado") {
      if (!current.company_name.trim() || !(current.quote_items ?? []).length) {
        throw new Error("Preencha empresa e ao menos um item antes de enviar.");
      }
      if (data.channel === "whatsapp") {
        if (!toWhatsAppPhone(current.phone)) {
          throw new Error("Informe o WhatsApp do contato, com DDD.");
        }
      } else if (!isValidEmail(current.email)) {
        throw new Error("Preencha um e-mail válido antes de enviar.");
      } else {
        const sent = await sendQuoteSent({ ...current, quote_items: current.quote_items ?? [] });
        if (!sent) {
          throw new Error(
            "O e-mail da loja ainda não está ligado. Envie pelo WhatsApp ou baixe o PDF.",
          );
        }
      }
    }
    const { error: updateError } = await supabase
      .from("quotes")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (updateError) throw new Error(updateError.message);
    return true;
  });

export const convertQuote = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data: quote } = await supabase.from("quotes").select(quoteSelect).eq("id", id).single();
    const current = quote as Quote | null;
    const { data: catalog } = await supabase.from("products").select("id, stock");
    const shortages = quoteStockGaps(
      current?.quote_items ?? [],
      (catalog ?? []) as { id: string; stock: number }[],
    );
    const { data: orderId, error } = await supabase.rpc("convert_quote", { p_quote_id: id });
    if (error || typeof orderId !== "string")
      throw new Error(convertQuoteError(error?.message ?? "Não converteu o orçamento."));
    const { data: order } = await supabase
      .from("orders")
      .select(`${orderSelect}, access_token`)
      .eq("id", orderId)
      .single();
    const items = (
      (order?.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? []
    ).map((item) => ({
      title: item.name,
      quantity: item.qty,
      unit_price: item.unit_price,
    }));
    if ((order?.shipping_cost ?? 0) > 0) {
      items.push({ title: "Frete", quantity: 1, unit_price: order?.shipping_cost ?? 0 });
    }
    const doc = digitsOnly((order as { cpf?: string } | null)?.cpf ?? "");
    const accessToken = (order as { access_token?: string | null } | null)?.access_token ?? null;
    const preference = await createCheckoutPreference({
      orderId,
      items,
      payerEmail: order?.email,
      payerCpf: doc.length === 11 ? doc : null,
      payerCnpj: doc.length === 14 ? doc : null,
      ...(accessToken ? { accessToken } : {}),
    });
    if (preference?.checkoutUrl) {
      await supabase
        .from("orders")
        .update({ payment_url: preference.checkoutUrl })
        .eq("id", orderId);
    }
    void sendOrderReceived({
      id: orderId,
      customer_name: order?.customer_name ?? "",
      email: order?.email,
      status: "aguardando_pagamento",
      subtotal: order?.subtotal ?? 0,
      shipping_cost: order?.shipping_cost ?? 0,
      total: order?.total ?? 0,
      items:
        (order?.order_items as { name: string; qty: number; unit_price: number }[] | null) ?? [],
      access_token: accessToken,
    });
    return { orderId, paymentUrl: preference?.checkoutUrl ?? null, shortages };
  });

const financeEntrySelect =
  "id,type,status,description,category_id,account_id,amount,due_date,paid_at,source_type,source_id,note,attachment_path,created_at,updated_at,financial_categories(name,slug,type),financial_accounts(name,slug)";

export const loadFinanceModule = createServerFn({ method: "GET" }).handler(async () => {
  const { supabase } = await requireAdmin();
  const [accounts, categories, entries] = await Promise.all([
    supabase.from("financial_accounts").select("*").order("created_at"),
    supabase.from("financial_categories").select("*").order("sort_order").order("name"),
    supabase
      .from("financial_entries")
      .select(financeEntrySelect)
      .order("due_date", { ascending: false }),
  ]);
  if (accounts.error) throw new Error(accounts.error.message);
  if (categories.error) throw new Error(categories.error.message);
  if (entries.error) throw new Error(entries.error.message);
  return {
    accounts: (accounts.data ?? []) as FinancialAccount[],
    categories: (categories.data ?? []) as FinancialCategory[],
    entries: (entries.data ?? []) as FinancialEntry[],
  };
});

export type FinancialAccountInput = {
  id?: string;
  name: string;
  kind: FinancialAccountKind;
  opening_balance: number;
  active: boolean;
};

export const saveFinancialAccount = createServerFn({ method: "POST" })
  .validator((input: FinancialAccountInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const name = data.name.trim();
    if (!name) throw new Error("Informe o nome da conta.");
    if (data.id) {
      const { error } = await supabase
        .from("financial_accounts")
        .update({
          name,
          kind: data.kind,
          opening_balance: data.opening_balance,
          active: data.active,
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return true;
    }
    const payload = {
      name,
      slug: slugifyFinanceName(name),
      kind: data.kind,
      opening_balance: data.opening_balance,
      active: data.active,
    };
    const { error } = await supabase.from("financial_accounts").insert(payload);
    if (error?.code === "23505") {
      const { error: retryError } = await supabase.from("financial_accounts").insert({
        ...payload,
        slug: `${payload.slug}_${Date.now().toString(36).slice(-4)}`,
      });
      if (retryError) throw new Error(retryError.message);
      return true;
    }
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteFinancialAccount = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { count, error: countError } = await supabase
      .from("financial_entries")
      .select("id", { count: "exact", head: true })
      .eq("account_id", id);
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) > 0) {
      throw new Error("Essa conta já tem lançamento. Desative em vez de apagar.");
    }
    const { error } = await supabase.from("financial_accounts").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export type FinancialCategoryInput = {
  id?: string;
  name: string;
  type: FinancialEntryType;
  active: boolean;
  sort_order: number;
};

export const saveFinancialCategory = createServerFn({ method: "POST" })
  .validator((input: FinancialCategoryInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const name = data.name.trim();
    if (!name) throw new Error("Informe o nome da categoria.");
    if (data.id) {
      const { error } = await supabase
        .from("financial_categories")
        .update({
          name,
          active: data.active,
          sort_order: data.sort_order,
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return true;
    }
    const payload = {
      name,
      slug: slugifyFinanceName(name),
      type: data.type,
      active: data.active,
      sort_order: data.sort_order,
    };
    const { error } = await supabase.from("financial_categories").insert(payload);
    if (error?.code === "23505") {
      const { error: retryError } = await supabase.from("financial_categories").insert({
        ...payload,
        slug: `${payload.slug}_${Date.now().toString(36).slice(-4)}`,
      });
      if (retryError) throw new Error(retryError.message);
      return true;
    }
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteFinancialCategory = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { count, error: countError } = await supabase
      .from("financial_entries")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id);
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) > 0) {
      throw new Error("Essa categoria já tem lançamento. Desative em vez de apagar.");
    }
    const { error } = await supabase.from("financial_categories").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export type ManualFinancialEntryInput = {
  id?: string;
  type: FinancialEntryType;
  description: string;
  category_id: string;
  account_id: string | null;
  amount: number;
  due_date: string;
  paid_at: string | null;
  note: string | null;
  attachment_path: string | null;
  settled: boolean;
};

export const saveManualFinancialEntry = createServerFn({ method: "POST" })
  .validator((input: ManualFinancialEntryInput) => input)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    const description = data.description.trim();
    if (!description) throw new Error("Informe a descrição.");
    if (data.amount < 0) throw new Error("Valor não pode ser negativo.");
    if (!data.category_id) throw new Error("Escolha a categoria.");
    const settled = data.settled;
    if (settled && !data.account_id) throw new Error("Para dar baixa, escolha a conta.");
    const paidAt = settled ? data.paid_at || data.due_date : null;
    const payload = {
      type: data.type,
      status: settled ? "liquidado" : "pendente",
      description,
      category_id: data.category_id,
      account_id: settled ? data.account_id : data.account_id,
      amount: data.amount,
      due_date: data.due_date,
      paid_at: paidAt,
      source_type: "manual",
      note: data.note?.trim() || null,
      attachment_path: data.attachment_path,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { data: current, error: currentError } = await supabase
        .from("financial_entries")
        .select("id, source_type")
        .eq("id", data.id)
        .single();
      if (currentError || !current)
        throw new Error(currentError?.message ?? "Lançamento não encontrado.");
      if (current.source_type !== "manual") {
        throw new Error("Esse lançamento vem de pedido, compra ou gasto. Edite na tela de origem.");
      }
      const { error } = await supabase.from("financial_entries").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return true;
    }
    const { error } = await supabase.from("financial_entries").insert(payload);
    if (error) throw new Error(error.message);
    return true;
  });

export const settleFinancialEntry = createServerFn({ method: "POST" })
  .validator(
    (input: {
      id: string;
      account_id: string;
      paid_at: string;
      note?: string;
      attachment_path?: string | null;
    }) => input,
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin();
    if (!data.account_id) throw new Error("Escolha a conta da baixa.");
    const { data: current, error: currentError } = await supabase
      .from("financial_entries")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (currentError || !current)
      throw new Error(currentError?.message ?? "Lançamento não encontrado.");
    if (current.status !== "pendente")
      throw new Error("Só dá para baixar o que ainda está pendente.");
    const { error } = await supabase
      .from("financial_entries")
      .update({
        status: "liquidado",
        account_id: data.account_id,
        paid_at: data.paid_at,
        note: data.note?.trim() || null,
        attachment_path: data.attachment_path ?? undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return true;
  });

export const deleteManualFinancialEntry = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireAdmin();
    const { data: current, error: currentError } = await supabase
      .from("financial_entries")
      .select("id, source_type, attachment_path")
      .eq("id", id)
      .single();
    if (currentError || !current)
      throw new Error(currentError?.message ?? "Lançamento não encontrado.");
    if (current.source_type !== "manual") {
      throw new Error("Esse lançamento vem de pedido, compra ou gasto. Apague na tela de origem.");
    }
    if (current.attachment_path) {
      await supabase.storage.from("financeiro").remove([current.attachment_path as string]);
    }
    const { error } = await supabase.from("financial_entries").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  });

export const getFinancialAttachmentUrl = createServerFn({ method: "POST" })
  .validator((path: string) => path)
  .handler(async ({ data: path }) => {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.storage
      .from("financeiro")
      .createSignedUrl(path, 60 * 10);
    if (error || !data?.signedUrl) throw new Error(error?.message ?? "Não abriu o comprovante.");
    return data.signedUrl;
  });
