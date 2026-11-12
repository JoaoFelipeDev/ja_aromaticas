import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ConfigTab,
  FluxoTab,
  LancamentosTab,
  PagarTab,
  ReceberTab,
  RelatoriosTab,
} from "@/components/admin/financeiro";
import { AdminShell } from "@/components/admin/ui";
import { loadFinanceModule } from "@/lib/admin/api";
import { isFinanceTab, type FinanceTab } from "@/lib/admin/finance-ledger";

const tabs: { value: FinanceTab; label: string }[] = [
  { value: "fluxo", label: "Fluxo de caixa" },
  { value: "pagar", label: "Contas a pagar" },
  { value: "receber", label: "Contas a receber" },
  { value: "lancamentos", label: "Lançamentos" },
  { value: "relatorios", label: "Relatórios" },
  { value: "config", label: "Configurações" },
];

export const Route = createFileRoute("/admin/financeiro")({
  validateSearch: (search: Record<string, unknown>): { aba?: FinanceTab } => ({
    aba: isFinanceTab(search.aba) ? search.aba : undefined,
  }),
  loader: () => loadFinanceModule(),
  head: () => ({ meta: [{ title: "Financeiro — Admin JS Aromas" }] }),
  component: Financeiro,
});

function Financeiro() {
  const initial = Route.useLoaderData();
  const { aba } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/financeiro" });
  const tab: FinanceTab = aba ?? "fluxo";
  const [data, setData] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);

  const setTab = (next: FinanceTab) => {
    void navigate({ search: { aba: next } });
  };

  const onChanged = async (text: string) => {
    setMessage(text);
    setData(await loadFinanceModule());
  };

  return (
    <AdminShell title="Financeiro">
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Isto é o caderninho da loja: o que entrou e o que saiu. Não é o checkout da vitrine e não se
        conecta ao Nubank nem ao Mercado Pago. Cliente continua pagando na loja (Pix ou cartão);
        aqui vocês só acompanham o dinheiro.
      </p>
      <div className="mb-8 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`rounded-full border px-3 py-1 text-sm ${tab === item.value ? "border-gold bg-gold/15" : "border-gold/30"}`}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "fluxo" && <FluxoTab accounts={data.accounts} entries={data.entries} />}
      {tab === "pagar" && <PagarTab {...data} onChanged={onChanged} />}
      {tab === "receber" && <ReceberTab {...data} onChanged={onChanged} />}
      {tab === "lancamentos" && <LancamentosTab {...data} />}
      {tab === "relatorios" && <RelatoriosTab {...data} />}
      {tab === "config" && <ConfigTab {...data} onChanged={onChanged} />}
      {message && <p className="mt-6 text-sm">{message}</p>}
    </AdminShell>
  );
}
