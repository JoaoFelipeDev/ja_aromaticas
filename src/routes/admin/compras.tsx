import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, Field, Money, fieldClass } from "@/components/admin/ui";
import { loadPurchases, loadSupplies, recordExpense, recordPurchase } from "@/lib/admin/api";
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
    const [{ purchases, expenses }, supplies] = await Promise.all([loadPurchases(), loadSupplies()]);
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
  const purchaseTotal = useMemo(() => purchases.reduce((sum, row) => sum + Number(row.total_cost), 0), [purchases]);
  const expenseTotal = useMemo(() => expenses.reduce((sum, row) => sum + Number(row.amount), 0), [expenses]);

  const setTab = (next: "compras" | "gastos") => {
    void navigate({ search: { aba: next } });
  };

  const reload = async () => {
    const data = await loadPurchases();
    setPurchases(data.purchases);
    setExpenses(data.expenses);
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
          <p className="mt-2 text-sm text-muted-foreground">Cera, essência, pavio, vidro, embalagem. Precisa existir em Insumos antes.</p>
        </button>
        <button
          type="button"
          className={`rounded-lg border p-4 text-left ${tab === "gastos" ? "border-gold bg-gold/10" : "border-gold/25"}`}
          onClick={() => setTab("gastos")}
        >
          <p className="eyebrow">Loja e atelier</p>
          <p className="mt-2 font-serif text-2xl">Gastos gerais</p>
          <p className="mt-2 text-sm text-muted-foreground">Impressora, guilhotina, anúncio, taxa do cartão, frete extra.</p>
        </button>
      </div>
      {tab === "compras" ? (
        <section>
          <p className="mb-4 text-sm">Total registrado: <Money value={purchaseTotal} /></p>
          <PurchaseForm
            supplies={initial.supplies}
            onSaved={async () => {
              await reload();
              setMessage("Compra lançada.");
            }}
          />
          <table className="mt-8 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground"><tr><th className="py-2">Data</th><th>Insumo</th><th>Pacotes</th><th>Total</th></tr></thead>
            <tbody>
              {purchases.map((row) => (
                <tr key={row.id} className="border-t border-gold/15">
                  <td className="py-3">{row.purchased_at}</td>
                  <td>{row.supplies?.name ?? row.supply_id}</td>
                  <td>{Number(row.packages)}</td>
                  <td>{formatBRL(Number(row.total_cost))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section>
          <p className="mb-4 text-sm">Total registrado: <Money value={expenseTotal} /></p>
          <ExpenseForm onSaved={async () => { await reload(); setMessage("Gasto lançado."); }} />
          <table className="mt-8 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground"><tr><th className="py-2">Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th></tr></thead>
            <tbody>
              {expenses.map((row) => (
                <tr key={row.id} className="border-t border-gold/15">
                  <td className="py-3">{row.spent_at}</td>
                  <td>{row.description}</td>
                  <td>{expenseLabel[row.category] ?? row.category}</td>
                  <td>{formatBRL(Number(row.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {message && <p className="mt-6 text-sm">{message}</p>}
    </AdminShell>
  );
}

function PurchaseForm({ supplies, onSaved }: { supplies: { id: string; name: string }[]; onSaved: () => Promise<void> }) {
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
        void recordPurchase({ data: { supply_id: supplyId, packages, total_cost: total, supplier, note, purchased_at: date } }).then(onSaved);
      }}
    >
      <p className="md:col-span-3 text-sm text-muted-foreground">
        Só o que entra na vela. Impressora e guilhotina ficam em Gastos gerais. Se o item ainda não aparece na lista, cadastre em <Link to="/admin/insumos" className="text-gold-deep">Insumos</Link>.
      </p>
      <Field label="Insumo">
        <select className={fieldClass} value={supplyId} onChange={(event) => setSupplyId(event.target.value)} required>
          {supplies.length === 0 && <option value="">Cadastre um insumo primeiro</option>}
          {supplies.map((supply) => <option key={supply.id} value={supply.id}>{supply.name}</option>)}
        </select>
      </Field>
      <Field label="Pacotes"><input className={fieldClass} type="number" min={0.01} step="0.01" value={packages} onChange={(event) => setPackages(Number(event.target.value))} /></Field>
      <Field label="Custo total"><input className={fieldClass} type="number" min={0} step="0.01" value={total} onChange={(event) => setTotal(Number(event.target.value))} /></Field>
      <Field label="Fornecedor"><input className={fieldClass} value={supplier} onChange={(event) => setSupplier(event.target.value)} /></Field>
      <Field label="Data"><input className={fieldClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <Field label="Nota"><input className={fieldClass} value={note} onChange={(event) => setNote(event.target.value)} /></Field>
      <button className="btn-gold md:col-span-3 px-4 py-2">Lançar compra</button>
    </form>
  );
}

function ExpenseForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"marketing" | "frete" | "taxas" | "equipamento" | "outros">("equipamento");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return (
    <form
      className="grid gap-3 rounded-lg border border-gold/20 p-4 md:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        void recordExpense({ data: { description, category, amount, spent_at: date } }).then(onSaved);
      }}
    >
      <p className="md:col-span-2 text-sm text-muted-foreground">
        Exemplo: impressora, guilhotina, adesivo, anúncio no Instagram. Não mistura com cera ou vidro.
      </p>
      <Field label="Descrição"><input className={fieldClass} required placeholder="Impressora, guilhotina…" value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <Field label="Categoria">
        <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
          <option value="equipamento">Equipamento</option>
          <option value="marketing">Marketing</option>
          <option value="frete">Frete</option>
          <option value="taxas">Taxas</option>
          <option value="outros">Outros</option>
        </select>
      </Field>
      <Field label="Valor"><input className={fieldClass} type="number" min={0} step="0.01" value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></Field>
      <Field label="Data"><input className={fieldClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <button className="btn-gold md:col-span-2 px-4 py-2">Lançar gasto</button>
    </form>
  );
}
