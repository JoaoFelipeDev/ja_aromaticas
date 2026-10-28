import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, Field, FileButton, MarginBadge, Money, fieldClass } from "@/components/admin/ui";
import { adjustProductStock, loadAdminProducts, saveProduct, type ProductInput } from "@/lib/admin/api";
import { calculateProfitMargin } from "@/lib/admin/finance";
import type { AdminProduct } from "@/lib/admin/types";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export const Route = createFileRoute("/admin/produtos")({
  loader: () => loadAdminProducts(),
  head: () => ({ meta: [{ title: "Produtos — Admin JS Aromas" }] }),
  component: Produtos,
});

const empty: ProductInput = {
  id: "",
  name: "",
  note: "",
  price: 0,
  old_price: null,
  badge: null,
  rating: 5,
  image_path: "",
  hover_image_path: "",
  stock: 0,
  min_stock: 3,
  production_cost: 0,
  category: "velas",
  scent: "florais",
  description: "",
  burn_hours: 40,
  sort_order: 0,
  active: true,
};

function Produtos() {
  const initial = Route.useLoaderData();
  const [products, setProducts] = useState(initial);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ProductInput | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const filtered = useMemo(
    () => products.filter((product) => `${product.name} ${product.id}`.toLowerCase().includes(query.toLowerCase())),
    [products, query],
  );

  const refresh = () => loadAdminProducts().then(setProducts);

  return (
    <AdminShell
      title="Produtos"
      actions={<button type="button" className="btn-gold px-4 py-2" onClick={() => setEditing({ ...empty })}>Novo</button>}
    >
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Aqui é o catálogo da vitrine. Compra de impressora ou guilhotina vai em{" "}
        <Link to="/admin/compras" search={{ aba: "gastos" }} className="text-gold-deep">Gastos gerais</Link>.
      </p>
      <input className={`${fieldClass} mb-6 max-w-sm`} placeholder="Buscar" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Produto</th>
              <th>Preço</th>
              <th>Custo</th>
              <th>Margem</th>
              <th>Estoque</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => {
              const margin = calculateProfitMargin(product.price, Number(product.production_cost));
              const low = product.stock <= product.min_stock;
              return (
                <tr key={product.id} className="border-t border-gold/15">
                  <td className="py-3">
                    <p className="font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{product.id}{!product.active ? " · oculto" : ""}</p>
                  </td>
                  <td><Money value={product.price} /></td>
                  <td><Money value={Number(product.production_cost)} /></td>
                  <td><MarginBadge margin={margin} /></td>
                  <td className={low ? "text-rose-700" : ""}>{product.stock}{low ? " · baixo" : ""}</td>
                  <td className="text-right">
                    <button type="button" className="text-gold-deep" onClick={() => setEditing(toInput(product))}>Editar</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && (
        <ProductForm
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await refresh();
            setEditing(null);
            setMessage("Produto salvo.");
          }}
        />
      )}
      {message && <p className="mt-4 text-sm">{message}</p>}
    </AdminShell>
  );
}

function toInput(product: AdminProduct): ProductInput {
  return {
    id: product.id,
    name: product.name,
    note: product.note,
    price: product.price,
    old_price: product.old_price,
    badge: product.badge,
    rating: product.rating,
    image_path: product.image_path,
    hover_image_path: product.hover_image_path,
    stock: product.stock,
    min_stock: product.min_stock,
    production_cost: Number(product.production_cost),
    category: product.category,
    scent: product.scent,
    description: product.description,
    burn_hours: product.burn_hours,
    sort_order: product.sort_order,
    active: product.active,
  };
}

function ProductForm({ value, onClose, onSaved }: { value: ProductInput; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustNote, setAdjustNote] = useState("");
  const creating = !value.name;

  const upload = async (file: File, kind: "image_path" | "hover_image_path") => {
    if (!form.id) {
      setError("Defina o slug antes de enviar a foto.");
      return;
    }
    const path = `${form.id}-${kind === "image_path" ? "1" : "2"}.jpg`;
    const { error: uploadError } = await getBrowserSupabase().storage.from("produtos").upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    setForm((current) => ({ ...current, [kind]: path }));
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-cafe/40 px-4">
      <form
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-background p-6"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          void saveProduct({ data: form }).then(onSaved).catch((err: unknown) => {
            setPending(false);
            setError(err instanceof Error ? err.message : "Não salvou.");
          });
        }}
      >
        <h2 className="font-serif text-3xl">{creating ? "Novo produto" : "Editar produto"}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Slug">
            <input className={fieldClass} required value={form.id} onChange={(event) => setForm({ ...form, id: event.target.value.trim() })} disabled={!creating} />
          </Field>
          <Field label="Nome">
            <input className={fieldClass} required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="Nota">
            <input className={fieldClass} required value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
          </Field>
          <Field label="Preço">
            <input className={fieldClass} type="number" min={0} required value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} />
          </Field>
          <Field label="Preço antigo">
            <input className={fieldClass} type="number" min={0} value={form.old_price ?? ""} onChange={(event) => setForm({ ...form, old_price: event.target.value ? Number(event.target.value) : null })} />
          </Field>
          <Field label="Custo de produção">
            <input className={fieldClass} type="number" min={0} step="0.01" value={form.production_cost} onChange={(event) => setForm({ ...form, production_cost: Number(event.target.value) })} />
          </Field>
          <Field label="Estoque">
            <input className={fieldClass} type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} />
          </Field>
          <Field label="Estoque mínimo">
            <input className={fieldClass} type="number" value={form.min_stock} onChange={(event) => setForm({ ...form, min_stock: Number(event.target.value) })} />
          </Field>
          <Field label="Categoria">
            <select className={fieldClass} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as ProductInput["category"] })}>
              <option value="velas">Velas</option>
              <option value="difusores">Difusores</option>
              <option value="home-spray">Home spray</option>
              <option value="kits">Kits</option>
            </select>
          </Field>
          <Field label="Aroma">
            <select className={fieldClass} value={form.scent ?? ""} onChange={(event) => setForm({ ...form, scent: (event.target.value || null) as ProductInput["scent"] })}>
              <option value="">Sem família</option>
              <option value="florais">Florais</option>
              <option value="amadeirados">Amadeirados</option>
              <option value="citricos">Cítricos</option>
              <option value="gourmand">Gourmand</option>
              <option value="frescos">Frescos</option>
            </select>
          </Field>
          <Field label="Selo">
            <select className={fieldClass} value={form.badge ?? ""} onChange={(event) => setForm({ ...form, badge: event.target.value || null })}>
              <option value="">Nenhum</option>
              <option value="Novo">Novo</option>
              <option value="Mais vendido">Mais vendido</option>
            </select>
          </Field>
          <Field label="Horas de queima">
            <input className={fieldClass} type="number" value={form.burn_hours ?? ""} onChange={(event) => setForm({ ...form, burn_hours: event.target.value ? Number(event.target.value) : null })} />
          </Field>
          <Field label="Ordem">
            <input className={fieldClass} type="number" value={form.sort_order} onChange={(event) => setForm({ ...form, sort_order: Number(event.target.value) })} />
          </Field>
          <Field label="Foto principal">
            <FileButton onFile={(file) => void upload(file, "image_path")} />
            <p className="text-xs text-muted-foreground">{form.image_path || "sem arquivo"}</p>
          </Field>
          <Field label="Foto hover">
            <FileButton onFile={(file) => void upload(file, "hover_image_path")} />
            <p className="text-xs text-muted-foreground">{form.hover_image_path || "sem arquivo"}</p>
          </Field>
        </div>
        <Field label="Descrição">
          <textarea className={`${fieldClass} mt-4 min-h-28`} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />
          Visível na loja
        </label>
        {!creating && (
          <div className="mt-6 grid gap-3 rounded-md border border-gold/20 p-4 sm:grid-cols-[8rem_1fr_auto]">
            <input className={fieldClass} type="number" value={adjustQty} onChange={(event) => setAdjustQty(Number(event.target.value))} placeholder="+/-" />
            <input className={fieldClass} value={adjustNote} onChange={(event) => setAdjustNote(event.target.value)} placeholder="Motivo do ajuste" />
            <button
              type="button"
              className="btn-outline-gold px-4"
              onClick={() => {
                void adjustProductStock({ data: { id: form.id, qty: adjustQty, note: adjustNote } }).then((stock) => {
                  setForm((current) => ({ ...current, stock }));
                  setAdjustQty(0);
                  setAdjustNote("");
                }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Ajuste falhou."));
              }}
            >
              Ajustar
            </button>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="btn-gold px-6 py-2 disabled:opacity-50" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </div>
  );
}
