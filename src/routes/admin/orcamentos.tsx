import { Outlet, createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell, StatusBadge, fieldClass } from "@/components/admin/ui";
import { createQuote, loadQuotes } from "@/lib/admin/api";
import { quoteStatusLabel, type QuoteStatus } from "@/lib/admin/quote";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/admin/orcamentos")({
  loader: () => loadQuotes(),
  head: () => ({ meta: [{ title: "Orçamentos — Admin JS Aromas" }] }),
  component: Orcamentos,
});

function Orcamentos() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname !== "/admin/orcamentos") return <Outlet />;
  return <OrcamentosLista />;
}

function OrcamentosLista() {
  const initial = Route.useLoaderData();
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState(initial);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const filtered = useMemo(() => quotes.filter((quote) => {
    if (status && quote.status !== status) return false;
    const hay = `${quote.company_name} ${quote.contact_name} ${quote.email} ${quote.id}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  }), [quotes, status, query]);

  return (
    <AdminShell
      title="Orçamentos"
      actions={
        <button
          type="button"
          className="btn-gold px-4 py-2 disabled:opacity-50"
          disabled={pending}
          onClick={() => {
            setPending(true);
            setMessage(null);
            void createQuote().then((id) => navigate({ to: "/admin/orcamentos/$id", params: { id } })).catch((err: unknown) => {
              setPending(false);
              setMessage(err instanceof Error ? err.message : "Não criou o orçamento.");
              void loadQuotes().then(setQuotes);
            });
          }}
        >
          {pending ? "Abrindo…" : "Novo"}
        </button>
      }
    >
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Para empresas, visita e venda off-line (velvet natalina, personalizado). Pode pegar do
        catálogo ou incluir um item avulso com nome, quantidade e preço. Envie o PDF no WhatsApp e,
        se aceitarem, gere o pedido. Encomenda grande não precisa ter o estoque pronto.
      </p>
      <div className="mb-6 flex flex-wrap gap-3">
        <input className={`${fieldClass} max-w-xs`} placeholder="Empresa, contato ou e-mail" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos os status</option>
          {(Object.keys(quoteStatusLabel) as QuoteStatus[]).map((value) => (
            <option key={value} value={value}>{quoteStatusLabel[value]}</option>
          ))}
        </select>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr><th className="py-2">Empresa</th><th>Status</th><th>Total</th><th>Validade</th><th /></tr>
        </thead>
        <tbody>
          {filtered.map((quote) => (
            <tr key={quote.id} className="border-t border-gold/15">
              <td className="py-3">
                <p>{quote.company_name || "Sem nome"}</p>
                <p className="text-xs text-muted-foreground">{quote.contact_name || quote.email || quote.id.slice(0, 8)}</p>
              </td>
              <td><StatusBadge status={quote.status} /></td>
              <td>{formatBRL(quote.total)}</td>
              <td>{quote.valid_until ? new Date(`${quote.valid_until}T12:00:00`).toLocaleDateString("pt-BR") : "—"}</td>
              <td className="text-right"><Link to="/admin/orcamentos/$id" params={{ id: quote.id }} className="text-gold-deep">Abrir</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      {filtered.length === 0 && <p className="mt-6 text-sm text-muted-foreground">Nenhum orçamento ainda.</p>}
      {message && <p className="mt-4 text-sm text-destructive">{message}</p>}
    </AdminShell>
  );
}
