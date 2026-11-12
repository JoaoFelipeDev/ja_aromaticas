import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, Field, Money, MoneyInput, fieldClass } from "@/components/admin/ui";
import {
  deleteExpense,
  deletePurchase,
  loadPurchases,
  loadSupplies,
  recordExpense,
  recordPurchase,
  updateExpense,
} from "@/lib/admin/api";
import type { Expense, Purchase } from "@/lib/admin/types";
import { formatBRL } from "@/data/mock";

const expenseLabel = {
  marketing: "Marketing",
  frete: "Frete",
  taxas: "Taxas",
  equipamento: "Equipamento",
  outros: "Outros",
} as const;

export const Route = createFileRoute("/admin/compras")({
  validateSearch: (search: Record<string, unknown>): { aba?: "compras" | "gastos" } => ({
    aba: search.aba === "gastos" ? "gastos" : search.aba === "compras" ? "compras" : undefined,
  }),
  loader: async () => {
    const [{ purchases, expenses }, supplies] = await Promise.all([
      loadPurchases(),
      loadSupplies(),
    ]);
    return { purchases, expenses, supplies };
  },
  head: () => ({ meta: [{ title: "Compras — Admin JS Aromas" }] }),
  component: Compras,
});

function Compras() {
  const initial = Route.useLoaderData();
  const { aba } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/compras" });
  const tab = aba === "gastos" ? "gastos" : "compras";
  const [purchases, setPurchases] = useState(initial.purchases);
  const [expenses, setExpenses] = useState(initial.expenses);
  const [message, setMessage] = useState<string | null>(null);
  const purchaseTotal = useMemo(
    () => purchases.reduce((sum, row) => sum + Number(row.total_cost), 0),
    [purchases],
  );
  const expenseTotal = useMemo(
    () => expenses.reduce((sum, row) => sum + Number(row.amount), 0),
    [expenses],
  );

  const setTab = (next: "compras" | "gastos") => {
    void navigate({ search: { aba: next } });
  };

  const reload = async () => {
    const data = await loadPurchases();
    setPurchases(data.purchases);
    setExpenses(data.expenses);
  };

  const removePurchase = async (row: Purchase) => {
    const name = row.supplies?.name ?? "esse insumo";
    if (!window.confirm(`Apagar a compra de “${name}”? O estoque desse insumo volta atrás.`))
      return;
    try {
      await deletePurchase({ data: row.id });
      await reload();
      setMessage("Compra apagada.");
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Não apagou a compra.");
    }
  };

  return (
    <AdminShell title="Compras e gastos">
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Insumo é o que vira vela. Gasto é o resto da loja: máquina, anúncio, taxa, aluguel.
      </p>
      <div className="mb-8 grid gap-3 md:grid-cols-2">
        <button
          type="button"
          className={`rounded-lg border p-4 text-left ${tab === "compras" ? "border-gold bg-gold/10" : "border-gold/25"}`}
          onClick={() => setTab("compras")}
        >
          <p className="eyebrow">Matéria-prima</p>
          <p className="mt-2 font-serif text-2xl">Compras de insumos</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Cera, essência, pavio, vidro, embalagem. Precisa existir em Insumos antes.
          </p>
        </button>
        <button
          type="button"
          className={`rounded-lg border p-4 text-left ${tab === "gastos" ? "border-gold bg-gold/10" : "border-gold/25"}`}
          onClick={() => setTab("gastos")}
        >
          <p className="eyebrow">Loja e atelier</p>
          <p className="mt-2 font-serif text-2xl">Gastos gerais</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Impressora, guilhotina, anúncio, taxa do cartão, frete extra.
          </p>
        </button>
      </div>
      {tab === "compras" ? (
        <section>
          <p className="mb-4 text-sm">
            Total registrado: <Money value={purchaseTotal} />
          </p>
          <PurchaseForm
            supplies={initial.supplies}
            onSaved={async () => {
              await reload();
              setMessage("Compra lançada.");
            }}
          />
          <table className="mt-8 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              <tr>
                <th className="py-2">Data</th>
                <th>Insumo</th>
                <th>Pacotes</th>
                <th>Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {purchases.map((row) => (
                <tr key={row.id} className="border-t border-gold/15">
                  <td className="py-3">{row.purchased_at}</td>
                  <td>{row.supplies?.name ?? row.supply_id}</td>
                  <td>{Number(row.packages)}</td>
                  <td>{formatBRL(Number(row.total_cost))}</td>
                  <td className="whitespace-nowrap text-right">
                    <button
                      type="button"
                      className="text-rose-700"
                      onClick={() => void removePurchase(row)}
                    >
                      Apagar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section>
          <p className="mb-4 text-sm">
            Total registrado: <Money value={expenseTotal} />
          </p>
          <ExpensesPanel
            expenses={expenses}
            onChanged={async (text) => {
              await reload();
              setMessage(text);
            }}
          />
        </section>
      )}
      {message && <p className="mt-6 text-sm">{message}</p>}
    </AdminShell>
  );
}

function PurchaseForm({
  supplies,
  onSaved,
}: {
  supplies: { id: string; name: string }[];
  onSaved: () => Promise<void>;
}) {
  const [supplyId, setSupplyId] = useState(supplies[0]?.id ?? "");
  const [packages, setPackages] = useState(1);
  const [total, setTotal] = useState(0);
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return (
    <form
      className="grid gap-3 rounded-lg border border-gold/20 p-4 md:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        void recordPurchase({
          data: {
            supply_id: supplyId,
            packages,
            total_cost: total,
            supplier,
            note,
            purchased_at: date,
          },
        }).then(onSaved);
      }}
    >
      <p className="md:col-span-3 text-sm text-muted-foreground">
        Só o que entra na vela. Impressora e guilhotina ficam em Gastos gerais. Se o item ainda não
        aparece na lista, cadastre em{" "}
        <Link to="/admin/insumos" className="text-gold-deep">
          Insumos
        </Link>
        .
      </p>
      <Field label="Insumo">
        <select
          className={fieldClass}
          value={supplyId}
          onChange={(event) => setSupplyId(event.target.value)}
          required
        >
          {supplies.length === 0 && <option value="">Cadastre um insumo primeiro</option>}
          {supplies.map((supply) => (
            <option key={supply.id} value={supply.id}>
              {supply.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Pacotes">
        <input
          className={fieldClass}
          type="number"
          min={0.01}
          step="0.01"
          value={packages}
          onChange={(event) => setPackages(Number(event.target.value))}
        />
      </Field>
      <Field label="Custo total">
        <MoneyInput value={total} onChange={(next) => setTotal(next ?? 0)} />
      </Field>
      <Field label="Fornecedor">
        <input
          className={fieldClass}
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
        />
      </Field>
      <Field label="Data">
        <input
          className={fieldClass}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>
      <Field label="Nota">
        <input
          className={fieldClass}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>
      <button className="btn-gold md:col-span-3 px-4 py-2">Lançar compra</button>
    </form>
  );
}

type ExpenseDraft = {
  id?: string;
  description: string;
  category: Expense["category"];
  amount: number;
  spent_at: string;
};

const emptyExpense = (): ExpenseDraft => ({
  description: "",
  category: "equipamento",
  amount: 0,
  spent_at: new Date().toISOString().slice(0, 10),
});

function ExpensesPanel({
  expenses,
  onChanged,
}: {
  expenses: Expense[];
  onChanged: (message: string) => Promise<void>;
}) {
  const [form, setForm] = useState<ExpenseDraft>(emptyExpense);

  const save = async () => {
    const payload = {
      description: form.description,
      category: form.category,
      amount: form.amount,
      spent_at: form.spent_at,
    };
    if (form.id) {
      await updateExpense({ data: { id: form.id, ...payload } });
      setForm(emptyExpense());
      await onChanged("Gasto atualizado.");
      return;
    }
    await recordExpense({ data: payload });
    setForm(emptyExpense());
    await onChanged("Gasto lançado.");
  };

  const remove = async (row: Expense) => {
    if (!window.confirm(`Apagar o gasto “${row.description}”? Isso não dá para desfazer.`)) return;
    await deleteExpense({ data: row.id });
    if (form.id === row.id) setForm(emptyExpense());
    await onChanged("Gasto apagado.");
  };

  return (
    <>
      <form
        className="grid gap-3 rounded-lg border border-gold/20 p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save().catch((err: unknown) => {
            void onChanged(err instanceof Error ? err.message : "Não foi possível salvar o gasto.");
          });
        }}
      >
        <p className="md:col-span-2 text-sm text-muted-foreground">
          Exemplo: impressora, guilhotina, adesivo, anúncio no Instagram. Não mistura com cera ou
          vidro.
          {form.id ? " Você está editando um lançamento." : ""}
        </p>
        <Field label="Descrição">
          <input
            className={fieldClass}
            required
            placeholder="Impressora, guilhotina…"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </Field>
        <Field label="Categoria">
          <select
            className={fieldClass}
            value={form.category}
            onChange={(event) =>
              setForm({ ...form, category: event.target.value as Expense["category"] })
            }
          >
            <option value="equipamento">Equipamento</option>
            <option value="marketing">Marketing</option>
            <option value="frete">Frete</option>
            <option value="taxas">Taxas</option>
            <option value="outros">Outros</option>
          </select>
        </Field>
        <Field label="Valor">
          <MoneyInput
            value={form.amount}
            onChange={(next) => setForm({ ...form, amount: next ?? 0 })}
          />
        </Field>
        <Field label="Data">
          <input
            className={fieldClass}
            type="date"
            value={form.spent_at}
            onChange={(event) => setForm({ ...form, spent_at: event.target.value })}
          />
        </Field>
        <div className="md:col-span-2 flex flex-wrap gap-2">
          <button className="btn-gold px-4 py-2">
            {form.id ? "Salvar alteração" : "Lançar gasto"}
          </button>
          {form.id && (
            <button
              type="button"
              className="btn-outline-gold px-4 py-2"
              onClick={() => setForm(emptyExpense())}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>
      <table className="mt-8 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Valor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {expenses.map((row) => (
            <tr key={row.id} className="border-t border-gold/15">
              <td className="py-3">{row.spent_at}</td>
              <td>{row.description}</td>
              <td>{expenseLabel[row.category] ?? row.category}</td>
              <td>{formatBRL(Number(row.amount))}</td>
              <td className="whitespace-nowrap text-right">
                <button
                  type="button"
                  className="text-gold-deep"
                  onClick={() =>
                    setForm({
                      id: row.id,
                      description: row.description,
                      category: row.category,
                      amount: Number(row.amount),
                      spent_at: String(row.spent_at).slice(0, 10),
                    })
                  }
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="ml-3 text-rose-700"
                  onClick={() => void remove(row)}
                >
                  Apagar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
