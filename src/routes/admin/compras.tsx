import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, Field, Money, fieldClass } from "@/components/admin/ui";
import { loadPurchases, loadSupplies, recordExpense, recordPurchase } from "@/lib/admin/api";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/admin/compras")({
  loader: async () => {
    const [{ purchases, expenses }, supplies] = await Promise.all([loadPurchases(), loadSupplies()]);
    return { purchases, expenses, supplies };
  },
  head: () => ({ meta: [{ title: "Compras — Admin JS Aromas" }] }),
  component: Compras,
});

function Compras() {
  const initial = Route.useLoaderData();
  const [tab, setTab] = useState<"compras" | "gastos">("compras");
  const [purchases, setPurchases] = useState(initial.purchases);
  const [expenses, setExpenses] = useState(initial.expenses);
  const [message, setMessage] = useState<string | null>(null);
  const purchaseTotal = useMemo(() => purchases.reduce((sum, row) => sum + Number(row.total_cost), 0), [purchases]);
  const expenseTotal = useMemo(() => expenses.reduce((sum, row) => sum + Number(row.amount), 0), [expenses]);

  const reload = async () => {
    const data = await loadPurchases();
    setPurchases(data.purchases);
    setExpenses(data.expenses);
  };

  return (
    <AdminShell title="Compras e gastos">
      <div className="mb-6 flex gap-3">
        <button type="button" className={tab === "compras" ? "btn-gold px-4 py-2" : "btn-outline-gold px-4 py-2"} onClick={() => setTab("compras")}>Compras de insumos</button>
        <button type="button" className={tab === "gastos" ? "btn-gold px-4 py-2" : "btn-outline-gold px-4 py-2"} onClick={() => setTab("gastos")}>Gastos gerais</button>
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
                  <td>{row.category}</td>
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
      <Field label="Insumo">
        <select className={fieldClass} value={supplyId} onChange={(event) => setSupplyId(event.target.value)}>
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
  const [category, setCategory] = useState<"marketing" | "frete" | "taxas" | "equipamento" | "outros">("outros");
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
      <Field label="Descrição"><input className={fieldClass} required value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <Field label="Categoria">
        <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
          <option value="marketing">Marketing</option>
          <option value="frete">Frete</option>
          <option value="taxas">Taxas</option>
          <option value="equipamento">Equipamento</option>
          <option value="outros">Outros</option>
        </select>
      </Field>
      <Field label="Valor"><input className={fieldClass} type="number" min={0} step="0.01" value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></Field>
      <Field label="Data"><input className={fieldClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <button className="btn-gold md:col-span-2 px-4 py-2">Lançar gasto</button>
    </form>
  );
}
