import type { Product } from "@/data/mock";

export type AdminProduct = {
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
  category: Product["category"];
  scent: Product["scent"] | null;
  description: string;
  burn_hours: number | null;
  sort_order: number;
  active: boolean;
};

export type SupplyCategory = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type SupplyUnit = {
  id: string;
  code: string;
  sort_order: number;
};

export type Supply = {
  id: string;
  name: string;
  category: string;
  unit_type: string;
  purchase_price: number;
  package_quantity: number;
  unit_cost: number;
  stock_quantity: number;
  min_stock: number;
};

export type RecipeLine = {
  id: string;
  product_id: string;
  supply_id: string;
  quantity_used: number;
};

export type Purchase = {
  id: string;
  supply_id: string;
  packages: number;
  total_cost: number;
  supplier: string | null;
  note: string | null;
  purchased_at: string;
  supplies?: { name: string } | null;
};

export type Expense = {
  id: string;
  description: string;
  category: "marketing" | "frete" | "taxas" | "equipamento" | "outros";
  amount: number;
  spent_at: string;
};

export type Coupon = {
  id: string;
  code: string;
  kind: "percentual" | "valor_fixo" | "frete_gratis";
  value: number;
  min_subtotal: number;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  uses: number;
  active: boolean;
};

export type AdminOrder = {
  id: string;
  status: string;
  subtotal: number;
  shipping_cost: number;
  shipping_carrier: string | null;
  total: number;
  discount: number;
  coupon_code: string | null;
  freight_free: boolean;
  customer_name: string;
  email: string | null;
  cpf: string | null;
  phone: string;
  address_line: string;
  address_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  zip: string;
  created_at: string;
  payment_method: string | null;
  tracking_code: string | null;
  payment_url: string | null;
  order_items: {
    id: string;
    name: string;
    unit_price: number;
    unit_cost: number;
    qty: number;
  }[];
};

export type SiteContent = {
  id: string;
  title: string;
  description: string;
  body: string[] | Record<string, string> | Array<Record<string, string>>;
};

export type Testimonial = {
  id: string;
  name: string;
  city: string;
  text: string;
  active: boolean;
  sort_order: number;
};

export type ShippingRate = {
  state: string;
  cost: number;
  days_min: number;
  days_max: number;
};

export type QuoteItem = {
  id: string;
  quote_id: string;
  product_id: string | null;
  name: string;
  unit_price: number;
  qty: number;
  sort_order: number;
};

export type Quote = {
  id: string;
  status: "rascunho" | "enviado" | "aceito" | "convertido" | "recusado";
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  cnpj: string;
  address_line: string;
  address_number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zip: string;
  note: string | null;
  shipping_cost: number;
  shipping_carrier: string | null;
  discount: number;
  subtotal: number;
  total: number;
  valid_until: string | null;
  order_id: string | null;
  created_at: string;
  quote_items: QuoteItem[];
};

export type CompanySettings = {
  name: string;
  legalName: string;
  email: string;
  whatsapp: string;
  whatsappDisplay: string;
  instagram: string;
  instagramHandle: string;
  address: string;
  cnpj: string;
  originCep: string;
  originCity: string;
};

export type FinancialAccountKind = "caixa" | "banco" | "carteira_digital";
export type FinancialEntryType = "receita" | "despesa";
export type FinancialEntryStatus = "pendente" | "liquidado" | "cancelado";
export type FinancialSourceType = "pedido" | "compra" | "gasto" | "manual";

export type FinancialAccount = {
  id: string;
  name: string;
  slug: string;
  kind: FinancialAccountKind;
  opening_balance: number;
  active: boolean;
  created_at: string;
};

export type FinancialCategory = {
  id: string;
  name: string;
  slug: string;
  type: FinancialEntryType;
  active: boolean;
  sort_order: number;
};

export type FinancialEntry = {
  id: string;
  type: FinancialEntryType;
  status: FinancialEntryStatus;
  description: string;
  category_id: string;
  account_id: string | null;
  amount: number;
  due_date: string;
  paid_at: string | null;
  source_type: FinancialSourceType;
  source_id: string;
  note: string | null;
  attachment_path: string | null;
  created_at: string;
  updated_at: string;
  financial_categories?: { name: string; slug: string; type: FinancialEntryType } | null;
  financial_accounts?: { name: string; slug: string } | null;
};
