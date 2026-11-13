import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AdminShell,
  Field,
  MarginBadge,
  Money,
  MoneyInput,
  fieldClass,
} from "@/components/admin/ui";
import {
  deleteSupply,
  deleteSupplyCategory,
  deleteSupplyUnit,
  loadAdminProducts,
  loadRecipes,
  loadSupplies,
  loadSupplyCatalog,
  produceBatch,
  saveRecipe,
  saveSupply,
  saveSupplyCategory,
  saveSupplyUnit,
  type SupplyInput,
} from "@/lib/admin/api";
import { calculateProfitMargin, calculateRecipeCost } from "@/lib/admin/finance";
import type { RecipeLine, Supply, SupplyCategory, SupplyUnit } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/insumos")({
  loader: async () => {
    const [supplies, recipes, products, catalog] = await Promise.all([
      loadSupplies(),
      loadRecipes(),
      loadAdminProducts(),
      loadSupplyCatalog(),
    ]);
    return { supplies, recipes, products, ...catalog };
  },
  head: () => ({ meta: [{ title: "Insumos — Admin JS Aromas" }] }),
  component: Insumos,
});

function emptySupply(categories: SupplyCategory[], units: SupplyUnit[]): SupplyInput {
  return {
    name: "",
    category: categories[0]?.slug ?? "",
    unit_type: units.find((row) => row.code === "G")?.code ?? units[0]?.code ?? "",
    purchase_price: 0,
    package_quantity: 1,
    stock_quantity: 0,
    min_stock: 0,
  };
}

function categoryLabel(categories: SupplyCategory[], slug: string) {
  return categories.find((row) => row.slug === slug)?.name ?? slug;
}

function Insumos() {
  const initial = Route.useLoaderData();
  const [supplies, setSupplies] = useState(initial.supplies);
  const [categories, setCategories] = useState(initial.categories);
  const [units, setUnits] = useState(initial.units);
  const [recipes, setRecipes] = useState(initial.recipes);
  const [products] = useState(initial.products);
  const [editing, setEditing] = useState<SupplyInput | null>(null);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [lines, setLines] = useState<{ supply_id: string; quantity_used: number }[]>([]);
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState<string | null>(null);

  const productRecipes = useMemo(
    () => recipes.filter((row) => row.product_id === productId),
    [recipes, productId],
  );
  const product = products.find((row) => row.id === productId);
  const cost = calculateRecipeCost(
    lines.length ? lines.map(toCost(supplies)) : productRecipes.map(toCost(supplies)),
  );
  const margin = calculateProfitMargin(product?.price ?? 0, cost);

  const openRecipe = (id: string) => {
    setProductId(id);
    setLines(
      recipes
        .filter((row) => row.product_id === id)
        .map((row) => ({ supply_id: row.supply_id, quantity_used: Number(row.quantity_used) })),
    );
  };

  const refreshCatalog = async () => {
    const catalog = await loadSupplyCatalog();
    setCategories(catalog.categories);
    setUnits(catalog.units);
    return catalog;
  };

  const refresh = async () => {
    const [nextSupplies, nextRecipes, catalog] = await Promise.all([
      loadSupplies(),
      loadRecipes(),
      loadSupplyCatalog(),
    ]);
    setSupplies(nextSupplies);
    setRecipes(nextRecipes);
    setCategories(catalog.categories);
    setUnits(catalog.units);
    setLines(
      nextRecipes
        .filter((row) => row.product_id === productId)
        .map((row) => ({ supply_id: row.supply_id, quantity_used: Number(row.quantity_used) })),
    );
  };

  const remove = async (supply: Supply) => {
    if (
      !window.confirm(
        `Apagar o insumo “${supply.name}”? Se estiver numa ficha, sai da ficha. Isso não dá para desfazer.`,
      )
    )
      return;
    try {
      await deleteSupply({ data: supply.id });
      if (editing?.id === supply.id) setEditing(null);
      await refresh();
      setMessage("Insumo apagado.");
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Não apagou o insumo.");
    }
  };

  const shownLines = lines.length ? lines : [{ supply_id: "", quantity_used: 0 }];

  return (
    <AdminShell
      title="Insumos e fichas"
      actions={
        <button
          type="button"
          className="btn-gold px-4 py-2"
          onClick={() => setEditing(emptySupply(categories, units))}
        >
          Novo insumo
        </button>
      }
    >
      <p className="mb-8 max-w-2xl text-sm text-muted-foreground">
        Insumo é matéria-prima da vela: cera, essência, pavio, vidro. Impressora, guilhotina e
        anúncio não entram aqui — lance em{" "}
        <Link to="/admin/compras" search={{ aba: "gastos" }} className="text-gold-deep">
          Gastos gerais
        </Link>
        . Categoria e unidade vocês cadastram, editam e apagam aqui embaixo.
      </p>
      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="font-serif text-2xl">Insumos</h2>
          <p className="mt-1 mb-4 max-w-lg text-sm text-muted-foreground">
            O que está no estoque: cera, essência, pavio, vidro, caixa. Balança, soprador e
            termômetro não entram aqui — vão em Gastos gerais.
          </p>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              <tr>
                <th className="py-2">Nome</th>
                <th>Custo un.</th>
                <th>Estoque</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {supplies.map((supply) => (
                <tr key={supply.id} className="border-t border-gold/15">
                  <td className="py-3">
                    {supply.name}
                    <p className="text-xs text-muted-foreground">
                      {categoryLabel(categories, supply.category)} · {supply.unit_type}
                    </p>
                  </td>
                  <td>
                    <Money value={Number(supply.unit_cost)} />
                  </td>
                  <td
                    className={
                      Number(supply.stock_quantity) <= Number(supply.min_stock)
                        ? "text-rose-700"
                        : ""
                    }
                  >
                    {Number(supply.stock_quantity)}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <button
                      type="button"
                      className="text-gold-deep"
                      onClick={() => setEditing({ ...supply, id: supply.id })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="ml-3 text-rose-700"
                      onClick={() => void remove(supply)}
                    >
                      Apagar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Ficha técnica</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Receita de cada vela. Escolhe o produto e diz o que entra em 1 unidade: gramas de cera,
            mililitros de essência, 1 pavio, 1 vidro. O custo e a margem saem daí. Produzir lote
            baixa esses insumos do estoque e soma as velas prontas. Sem receita, o custo fica R$
            0,00.
          </p>
          <select
            className={`${fieldClass} mt-4`}
            value={productId}
            onChange={(event) => openRecipe(event.target.value)}
          >
            {products.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
          <div className="mt-4 space-y-3">
            {shownLines.map((line, index) => (
              <div
                key={`${line.supply_id}-${index}`}
                className="grid grid-cols-[1fr_7rem_auto] gap-2"
              >
                <select
                  className={fieldClass}
                  value={line.supply_id}
                  onChange={(event) => {
                    const next = [...shownLines];
                    next[index] = { ...next[index]!, supply_id: event.target.value };
                    setLines(next);
                  }}
                >
                  <option value="">Insumo</option>
                  {supplies.map((supply) => (
                    <option key={supply.id} value={supply.id}>
                      {supply.name}
                    </option>
                  ))}
                </select>
                <input
                  className={fieldClass}
                  type="number"
                  min={0}
                  step="0.01"
                  value={line.quantity_used}
                  onChange={(event) => {
                    const next = [...shownLines];
                    next[index] = { ...next[index]!, quantity_used: Number(event.target.value) };
                    setLines(next);
                  }}
                />
                <button
                  type="button"
                  className="text-sm text-rose-700"
                  onClick={() => setLines(shownLines.filter((_, row) => row !== index))}
                >
                  Apagar
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-sm text-gold-deep"
              onClick={() => setLines([...shownLines, { supply_id: "", quantity_used: 0 }])}
            >
              + linha
            </button>
          </div>
          <p className="mt-4 text-sm">
            Custo de produção: <Money value={cost} />
          </p>
          {product && (
            <p className="mt-1 text-sm">
              Margem: <MarginBadge margin={margin} /> {margin < 20 ? "· margem baixa" : ""}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-gold px-5 py-2"
              onClick={() => {
                void saveRecipe({ data: { product_id: productId, lines } }).then(async () => {
                  setRecipes(await loadRecipes());
                  setMessage("Ficha salva.");
                });
              }}
            >
              Salvar ficha
            </button>
            <input
              className={`${fieldClass} w-24`}
              type="number"
              min={1}
              value={qty}
              onChange={(event) => setQty(Number(event.target.value))}
            />
            <button
              type="button"
              className="btn-outline-gold px-5 py-2"
              onClick={() => {
                void produceBatch({ data: { product_id: productId, qty } })
                  .then((batchCost) => {
                    setMessage(
                      `Lote produzido. Custo unitário ${batchCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`,
                    );
                    void loadSupplies().then(setSupplies);
                  })
                  .catch((err: unknown) =>
                    setMessage(err instanceof Error ? err.message : "Produção falhou."),
                  );
              }}
            >
              Produzir lote
            </button>
          </div>
        </section>
      </div>
      <CatalogLists
        categories={categories}
        units={units}
        onChanged={async (text) => {
          await refreshCatalog();
          setMessage(text);
        }}
      />
      {message && <p className="mt-6 text-sm">{message}</p>}
      {editing && (
        <SupplyForm
          value={editing}
          categories={categories}
          units={units}
          onClose={() => setEditing(null)}
          onCatalogChanged={refreshCatalog}
          onSaved={async () => {
            await refresh();
            setEditing(null);
          }}
          onDeleted={async () => {
            setEditing(null);
            await refresh();
            setMessage("Insumo apagado.");
          }}
        />
      )}
    </AdminShell>
  );
}

function toCost(supplies: Supply[]) {
  return (
    line:
      | Pick<RecipeLine, "supply_id" | "quantity_used">
      | { supply_id: string; quantity_used: number },
  ) => {
    const supply = supplies.find((row) => row.id === line.supply_id);
    return {
      quantityUsed: Number(line.quantity_used),
      unitCost: Number(supply?.unit_cost ?? 0),
      unitType: supply?.unit_type ?? "UN",
    };
  };
}

function CatalogLists({
  categories,
  units,
  onChanged,
}: {
  categories: SupplyCategory[];
  units: SupplyUnit[];
  onChanged: (text: string) => Promise<void>;
}) {
  const [categoryForm, setCategoryForm] = useState({ id: "", name: "" });
  const [unitForm, setUnitForm] = useState({ id: "", code: "" });

  return (
    <div className="mt-12 grid gap-10 lg:grid-cols-2">
      <section>
        <h2 className="font-serif text-2xl">Categorias</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Cera, essência, tampa, adesivo — o que vocês usarem. Edite o nome ou apague se não tiver
          insumo nela.
        </p>
        <form
          className="flex flex-wrap gap-3 rounded-lg border border-gold/20 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveSupplyCategory({
              data: {
                id: categoryForm.id || undefined,
                name: categoryForm.name,
              },
            })
              .then(async () => {
                setCategoryForm({ id: "", name: "" });
                await onChanged("Categoria salva.");
              })
              .catch((err: unknown) =>
                onChanged(err instanceof Error ? err.message : "Não salvou a categoria."),
              );
          }}
        >
          <Field label="Nome">
            <input
              className={fieldClass}
              required
              value={categoryForm.name}
              onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })}
            />
          </Field>
          <div className="flex items-end gap-2">
            <button className="btn-gold px-4 py-2">
              {categoryForm.id ? "Atualizar" : "Criar categoria"}
            </button>
            {categoryForm.id && (
              <button
                type="button"
                className="btn-outline-gold px-4 py-2"
                onClick={() => setCategoryForm({ id: "", name: "" })}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {categories.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">{row.name}</td>
                <td className="whitespace-nowrap text-right">
                  <button
                    type="button"
                    className="text-gold-deep"
                    onClick={() => setCategoryForm({ id: row.id, name: row.name })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="ml-3 text-rose-700"
                    onClick={() => {
                      if (!window.confirm(`Apagar a categoria “${row.name}”?`)) return;
                      void deleteSupplyCategory({ data: row.id })
                        .then(() => onChanged("Categoria apagada."))
                        .catch((err: unknown) =>
                          onChanged(err instanceof Error ? err.message : "Não apagou."),
                        );
                    }}
                  >
                    Apagar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Unidades</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          G, ML, UN, KG — ou outra, se precisar (L, CX…).
        </p>
        <form
          className="flex flex-wrap gap-3 rounded-lg border border-gold/20 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveSupplyUnit({
              data: {
                id: unitForm.id || undefined,
                code: unitForm.code,
              },
            })
              .then(async () => {
                setUnitForm({ id: "", code: "" });
                await onChanged("Unidade salva.");
              })
              .catch((err: unknown) =>
                onChanged(err instanceof Error ? err.message : "Não salvou a unidade."),
              );
          }}
        >
          <Field label="Unidade">
            <input
              className={fieldClass}
              required
              value={unitForm.code}
              onChange={(event) => setUnitForm({ ...unitForm, code: event.target.value })}
            />
          </Field>
          <div className="flex items-end gap-2">
            <button className="btn-gold px-4 py-2">
              {unitForm.id ? "Atualizar" : "Criar unidade"}
            </button>
            {unitForm.id && (
              <button
                type="button"
                className="btn-outline-gold px-4 py-2"
                onClick={() => setUnitForm({ id: "", code: "" })}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {units.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">{row.code}</td>
                <td className="whitespace-nowrap text-right">
                  <button
                    type="button"
                    className="text-gold-deep"
                    onClick={() => setUnitForm({ id: row.id, code: row.code })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="ml-3 text-rose-700"
                    onClick={() => {
                      if (!window.confirm(`Apagar a unidade “${row.code}”?`)) return;
                      void deleteSupplyUnit({ data: row.id })
                        .then(() => onChanged("Unidade apagada."))
                        .catch((err: unknown) =>
                          onChanged(err instanceof Error ? err.message : "Não apagou."),
                        );
                    }}
                  >
                    Apagar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function SupplyForm({
  value,
  categories,
  units,
  onClose,
  onCatalogChanged,
  onSaved,
  onDeleted,
}: {
  value: SupplyInput;
  categories: SupplyCategory[];
  units: SupplyUnit[];
  onClose: () => void;
  onCatalogChanged: () => Promise<unknown>;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [form, setForm] = useState(value);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [newUnit, setNewUnit] = useState("");
  const remove = async () => {
    if (!form.id) return;
    if (
      !window.confirm(
        `Apagar o insumo “${form.name}”? Se estiver numa ficha, sai da ficha. Isso não dá para desfazer.`,
      )
    )
      return;
    setPending(true);
    try {
      await deleteSupply({ data: form.id });
      await onDeleted();
    } catch (err: unknown) {
      setPending(false);
      setError(err instanceof Error ? err.message : "Não apagou.");
    }
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-cafe/40 px-4">
      <form
        className="w-full max-w-lg rounded-lg bg-background p-6"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          void saveSupply({ data: form })
            .then(onSaved)
            .catch((err: unknown) => {
              setPending(false);
              setError(err instanceof Error ? err.message : "Não salvou.");
            });
        }}
      >
        <h2 className="font-serif text-3xl">{form.id ? "Editar insumo" : "Novo insumo"}</h2>
        <div className="mt-4 grid gap-4">
          <Field label="Nome">
            <input
              className={fieldClass}
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoria">
              <select
                className={fieldClass}
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {categories.length === 0 && <option value="">Cadastre uma categoria</option>}
                {categories.map((row) => (
                  <option key={row.id} value={row.slug}>
                    {row.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unidade">
              <select
                className={fieldClass}
                value={form.unit_type}
                onChange={(event) => setForm({ ...form, unit_type: event.target.value })}
              >
                {units.length === 0 && <option value="">Cadastre uma unidade</option>}
                {units.map((row) => (
                  <option key={row.id} value={row.code}>
                    {row.code}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex gap-2">
              <input
                className={fieldClass}
                placeholder="Nova categoria"
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
              />
              <button
                type="button"
                className="shrink-0 text-sm text-gold-deep"
                disabled={pending || !newCategory.trim()}
                onClick={() => {
                  setPending(true);
                  void saveSupplyCategory({ data: { name: newCategory } })
                    .then(async (row) => {
                      setNewCategory("");
                      await onCatalogChanged();
                      setForm((current) => ({ ...current, category: row.slug }));
                      setPending(false);
                    })
                    .catch((err: unknown) => {
                      setPending(false);
                      setError(err instanceof Error ? err.message : "Não criou a categoria.");
                    });
                }}
              >
                Criar
              </button>
            </div>
            <div className="flex gap-2">
              <input
                className={fieldClass}
                placeholder="Nova unidade"
                value={newUnit}
                onChange={(event) => setNewUnit(event.target.value)}
              />
              <button
                type="button"
                className="shrink-0 text-sm text-gold-deep"
                disabled={pending || !newUnit.trim()}
                onClick={() => {
                  setPending(true);
                  void saveSupplyUnit({ data: { code: newUnit } })
                    .then(async (row) => {
                      setNewUnit("");
                      await onCatalogChanged();
                      setForm((current) => ({ ...current, unit_type: row.code }));
                      setPending(false);
                    })
                    .catch((err: unknown) => {
                      setPending(false);
                      setError(err instanceof Error ? err.message : "Não criou a unidade.");
                    });
                }}
              >
                Criar
              </button>
            </div>
          </div>
          <Field label="Preço da embalagem">
            <MoneyInput
              value={form.purchase_price}
              onChange={(next) => setForm({ ...form, purchase_price: next ?? 0 })}
            />
          </Field>
          <Field label="Quantidade da embalagem">
            <input
              className={fieldClass}
              type="number"
              min={0.001}
              step="0.001"
              value={form.package_quantity}
              onChange={(event) =>
                setForm({ ...form, package_quantity: Number(event.target.value) })
              }
            />
          </Field>
          <Field label="Estoque">
            <input
              className={fieldClass}
              type="number"
              value={form.stock_quantity}
              onChange={(event) => setForm({ ...form, stock_quantity: Number(event.target.value) })}
            />
          </Field>
          <Field label="Mínimo">
            <input
              className={fieldClass}
              type="number"
              value={form.min_stock}
              onChange={(event) => setForm({ ...form, min_stock: Number(event.target.value) })}
            />
          </Field>
        </div>
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          {form.id && (
            <button
              type="button"
              className="mr-auto text-rose-700"
              disabled={pending}
              onClick={() => void remove()}
            >
              Apagar
            </button>
          )}
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-gold px-5 py-2" disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
