import type { Product } from "@/data/mock";

export function foldText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function matchesProduct(product: Product, query: string) {
  const needle = foldText(query.trim());
  if (!needle) return true;
  return foldText(`${product.id} ${product.name} ${product.note} ${product.description} ${product.scent ?? ""} ${product.category}`).includes(needle);
}
