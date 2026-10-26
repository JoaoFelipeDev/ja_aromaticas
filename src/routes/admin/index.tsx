import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell, Money } from "@/components/admin/ui";
import { loadDashboard } from "@/lib/admin/api";
import { PERIOD_OPTIONS, type PeriodFilter, type PeriodPreset } from "@/lib/admin/period";
import { formatPercent } from "@/lib/admin/finance";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard — Admin JS Aromas" }] }),
  component: Dashboard,
});

function Dashboard() {
  const [filter, setFilter] = useState<PeriodFilter>({ preset: "month" });
  const [data, setData] = useState<Awaited<ReturnType<typeof loadDashboard>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    void loadDashboard({ data: filter }).then(setData).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Não foi possível carregar o dashboard.");
    });
  }, [filter]);

  return (
    <AdminShell title="Dashboard">
      <div className="mb-6 flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`rounded-full border px-3 py-1 text-sm ${filter.preset === option.value ? "border-gold bg-gold/15" : "border-gold/30"}`}
            onClick={() => setFilter({ preset: option.value as PeriodPreset })}
          >
            {option.label}
          </button>
        ))}
      </div>
      {filter.preset === "custom" && (
        <div className="mb-6 flex gap-3">
          <input type="date" className="rounded-md border border-gold/30 px-3 py-2 text-sm" value={filter.customStart ?? ""} onChange={(event) => setFilter({ ...filter, customStart: event.target.value })} />
          <input type="date" className="rounded-md border border-gold/30 px-3 py-2 text-sm" value={filter.customEnd ?? ""} onChange={(event) => setFilter({ ...filter, customEnd: event.target.value })} />
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!data ? <p className="text-sm text-muted-foreground">Carregando…</p> : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Receita" value={<Money value={data.revenue} />} hint={`${data.orders} pedidos`} />
            <Card label="Ticket médio" value={<Money value={data.ticket} />} />
            <Card label="Custo das vendas" value={<Money value={data.cogs + data.fees} />} hint={`Inclui taxa MP ${formatPercent(data.revenue ? (data.fees / data.revenue) * 100 : 0)}`} />
            <Card label="Lucro bruto" value={<Money value={data.gross} />} hint={formatPercent(data.revenue ? (data.gross / data.revenue) * 100 : 0)} />
            <Card label="Gastos do período" value={<Money value={data.spend} />} />
            <Card label="Lucro líquido" value={<Money value={data.net} />} />
            <Card label="Estoque investido" value={<Money value={data.inventory.invested} />} hint={`Potencial ${data.inventory.potential.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`} />
            <Card label="Pedidos pagos à separar" value={<span>{data.waiting}</span>} />
          </div>
          <section>
            <h2 className="font-serif text-2xl">Alertas</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {data.lowProducts.map((row) => <li key={row.id}>Produto {row.name} com estoque baixo ({row.stock}).</li>)}
              {data.lowSupplies.map((row) => <li key={row.id}>Insumo {row.name} com estoque baixo ({row.stock}).</li>)}
              {!data.lowProducts.length && !data.lowSupplies.length && <li className="text-muted-foreground">Nenhum estoque abaixo do mínimo.</li>}
            </ul>
          </section>
        </div>
      )}
    </AdminShell>
  );
}

function Card({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <article className="rounded-lg border border-gold/25 bg-card p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <div className="mt-2 font-serif text-3xl">{value}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </article>
  );
}
