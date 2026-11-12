import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Field, FileButton, Money, MoneyInput, fieldClass } from "@/components/admin/ui";
import { formatBRL } from "@/data/mock";
import {
  deleteFinancialAccount,
  deleteFinancialCategory,
  deleteManualFinancialEntry,
  getFinancialAttachmentUrl,
  saveFinancialAccount,
  saveFinancialCategory,
  saveManualFinancialEntry,
  settleFinancialEntry,
  type FinancialAccountInput,
  type FinancialCategoryInput,
  type ManualFinancialEntryInput,
} from "@/lib/admin/api";
import {
  accountKindLabel,
  buildAccountStatement,
  buildOverdueReport,
  buildSimpleDRE,
  computeEntryStatus,
  downloadCsv,
  entryMovementDate,
  entryStatusLabel,
  entryTypeLabel,
  getPeriodDateBounds,
  isDateInBounds,
  sourceTypeLabel,
  summarizeCashFlow,
  type DisplayStatus,
} from "@/lib/admin/finance-ledger";
import { PERIOD_OPTIONS, type PeriodFilter, type PeriodPreset } from "@/lib/admin/period";
import type {
  FinancialAccount,
  FinancialAccountKind,
  FinancialCategory,
  FinancialEntry,
  FinancialEntryType,
} from "@/lib/admin/types";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export type FinanceData = {
  accounts: FinancialAccount[];
  categories: FinancialCategory[];
  entries: FinancialEntry[];
};

type Props = FinanceData & {
  onChanged: (message: string) => Promise<void>;
};

const statusTone: Record<DisplayStatus, string> = {
  liquidado: "bg-emerald-100 text-emerald-800",
  pendente: "bg-amber-100 text-amber-800",
  atrasado: "bg-rose-100 text-rose-800",
  cancelado: "bg-muted text-cafe",
};

function FinanceStatus({ entry }: { entry: FinancialEntry }) {
  const status = computeEntryStatus(entry);
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ${statusTone[status]}`}>
      {entryStatusLabel[status]}
    </span>
  );
}

function PeriodBar({
  filter,
  onChange,
}: {
  filter: PeriodFilter;
  onChange: (next: PeriodFilter) => void;
}) {
  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`rounded-full border px-3 py-1 text-sm ${filter.preset === option.value ? "border-gold bg-gold/15" : "border-gold/30"}`}
            onClick={() =>
              onChange({
                preset: option.value as PeriodPreset,
                customStart: filter.customStart,
                customEnd: filter.customEnd,
              })
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      {filter.preset === "custom" && (
        <div className="flex gap-3">
          <input
            type="date"
            className="rounded-md border border-gold/30 px-3 py-2 text-sm"
            value={filter.customStart ?? ""}
            onChange={(event) => onChange({ ...filter, customStart: event.target.value })}
          />
          <input
            type="date"
            className="rounded-md border border-gold/30 px-3 py-2 text-sm"
            value={filter.customEnd ?? ""}
            onChange={(event) => onChange({ ...filter, customEnd: event.target.value })}
          />
        </div>
      )}
    </div>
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

async function uploadProof(file: File) {
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase();
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await getBrowserSupabase().storage.from("financeiro").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

function OriginLink({ entry }: { entry: FinancialEntry }) {
  if (entry.source_type === "pedido") {
    return (
      <Link to="/admin/pedidos/$id" params={{ id: entry.source_id }} className="text-gold-deep">
        Pedido
      </Link>
    );
  }
  if (entry.source_type === "compra") {
    return (
      <Link to="/admin/compras" search={{ aba: "compras" }} className="text-gold-deep">
        Compra
      </Link>
    );
  }
  if (entry.source_type === "gasto") {
    return (
      <Link to="/admin/compras" search={{ aba: "gastos" }} className="text-gold-deep">
        Gasto
      </Link>
    );
  }
  return <span className="text-muted-foreground">Avulso</span>;
}

async function openProof(path: string) {
  const url = await getFinancialAttachmentUrl({ data: path });
  window.open(url, "_blank", "noopener,noreferrer");
}

export function FluxoTab({ accounts, entries }: Pick<FinanceData, "accounts" | "entries">) {
  const [filter, setFilter] = useState<PeriodFilter>({ preset: "month" });
  const bounds = getPeriodDateBounds(filter);
  const summary = useMemo(
    () => summarizeCashFlow(accounts, entries, bounds),
    [accounts, entries, bounds],
  );

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Quanto tinha e quanto mexeu no período. Pedido pago na loja aparece em Mercado Pago. Compra
        e gasto aparecem no Banco (pode chamar de Nubank). O sistema não olha o app do banco: o
        saldo inicial vocês colocam na aba Configurações.
      </p>
      <PeriodBar filter={filter} onChange={setFilter} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Saldo realizado" value={<Money value={summary.totals.realizedBalance} />} />
        <Card label="Entradas" value={<Money value={summary.totals.inflows} />} />
        <Card label="Saídas" value={<Money value={summary.totals.outflows} />} />
        <Card
          label="Saldo previsto"
          value={<Money value={summary.totals.forecastBalance} />}
          hint={`A receber ${formatBRL(summary.totals.pendingInflows)} · a pagar ${formatBRL(summary.totals.pendingOutflows)}`}
        />
      </div>
      <table className="mt-8 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Conta</th>
            <th>Saldo inicial</th>
            <th>Entradas</th>
            <th>Saídas</th>
            <th>Realizado</th>
            <th>Previsto</th>
          </tr>
        </thead>
        <tbody>
          {summary.accounts.map((row) => (
            <tr key={row.accountId ?? "none"} className="border-t border-gold/15">
              <td className="py-3">{row.accountName}</td>
              <td>{formatBRL(row.startBalance)}</td>
              <td>{formatBRL(row.inflows)}</td>
              <td>{formatBRL(row.outflows)}</td>
              <td>{formatBRL(row.realizedBalance)}</td>
              <td>{formatBRL(row.forecastBalance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

type EntryDraft = {
  id?: string;
  description: string;
  category_id: string;
  account_id: string;
  amount: number;
  due_date: string;
  paid_at: string;
  note: string;
  attachment_path: string | null;
  settled: boolean;
};

function emptyDraft(categories: FinancialCategory[], type: FinancialEntryType): EntryDraft {
  const category = categories.find((row) => row.type === type && row.active);
  return {
    description: "",
    category_id: category?.id ?? "",
    account_id: "",
    amount: 0,
    due_date: new Date().toISOString().slice(0, 10),
    paid_at: new Date().toISOString().slice(0, 10),
    note: "",
    attachment_path: null,
    settled: false,
  };
}

function PayableReceivableTab({
  type,
  accounts,
  categories,
  entries,
  onChanged,
}: Props & { type: FinancialEntryType }) {
  const [status, setStatus] = useState<"abertos" | "todos">("abertos");
  const [form, setForm] = useState<EntryDraft>(() => emptyDraft(categories, type));
  const [settling, setSettling] = useState<FinancialEntry | null>(null);
  const [settleAccount, setSettleAccount] = useState(accounts.find((row) => row.active)?.id ?? "");
  const [settleDate, setSettleDate] = useState(new Date().toISOString().slice(0, 10));
  const [settleNote, setSettleNote] = useState("");
  const [settleFile, setSettleFile] = useState<string | null>(null);
  const typeCategories = categories.filter(
    (row) => row.type === type && (row.active || row.id === form.category_id),
  );
  const visible = useMemo(() => {
    return entries
      .filter((entry) => entry.type === type && entry.status !== "cancelado")
      .filter((entry) => {
        if (status === "todos") return true;
        const display = computeEntryStatus(entry);
        return display === "pendente" || display === "atrasado";
      })
      .sort(
        (a, b) =>
          a.due_date.localeCompare(b.due_date) ||
          a.description.localeCompare(b.description, "pt-BR"),
      );
  }, [entries, type, status]);

  const save = async () => {
    const payload: ManualFinancialEntryInput = {
      id: form.id,
      type,
      description: form.description,
      category_id: form.category_id,
      account_id: form.account_id || null,
      amount: form.amount,
      due_date: form.due_date,
      paid_at: form.settled ? form.paid_at : null,
      note: form.note || null,
      attachment_path: form.attachment_path,
      settled: form.settled,
    };
    await saveManualFinancialEntry({ data: payload });
    setForm(emptyDraft(categories, type));
    await onChanged(form.id ? "Lançamento atualizado." : "Lançamento criado.");
  };

  const settle = async () => {
    if (!settling) return;
    await settleFinancialEntry({
      data: {
        id: settling.id,
        account_id: settleAccount,
        paid_at: settleDate,
        note: settleNote || undefined,
        attachment_path: settleFile,
      },
    });
    setSettling(null);
    setSettleFile(null);
    setSettleNote("");
    await onChanged("Baixa registrada.");
  };

  const remove = async (row: FinancialEntry) => {
    if (!window.confirm(`Apagar “${row.description}”? Isso não dá para desfazer.`)) return;
    await deleteManualFinancialEntry({ data: row.id });
    if (form.id === row.id) setForm(emptyDraft(categories, type));
    await onChanged("Lançamento apagado.");
  };

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        {type === "despesa"
          ? "Aluguel, contador, parcela. Compra de insumo e gasto geral já entram sozinhos, liquidados."
          : "Receber de fora da loja. Pedido pago no Mercado Pago já aparece liquidado."}
      </p>
      <form
        className="grid gap-3 rounded-lg border border-gold/20 p-4 md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save().catch((err: unknown) => {
            void onChanged(err instanceof Error ? err.message : "Não salvou o lançamento.");
          });
        }}
      >
        <p className="md:col-span-3 text-sm text-muted-foreground">
          {form.id
            ? "Você está editando um lançamento avulso."
            : type === "despesa"
              ? "Nova conta a pagar."
              : "Nova conta a receber."}
        </p>
        <Field label="Descrição">
          <input
            className={fieldClass}
            required
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </Field>
        <Field label="Categoria">
          <select
            className={fieldClass}
            required
            value={form.category_id}
            onChange={(event) => setForm({ ...form, category_id: event.target.value })}
          >
            {typeCategories.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Valor">
          <MoneyInput
            value={form.amount}
            onChange={(next) => setForm({ ...form, amount: next ?? 0 })}
          />
        </Field>
        <Field label="Vencimento">
          <input
            className={fieldClass}
            type="date"
            required
            value={form.due_date}
            onChange={(event) => setForm({ ...form, due_date: event.target.value })}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.settled}
            onChange={(event) => setForm({ ...form, settled: event.target.checked })}
          />
          Já pago
        </label>
        {form.settled && (
          <>
            <Field label="Conta">
              <select
                className={fieldClass}
                required
                value={form.account_id}
                onChange={(event) => setForm({ ...form, account_id: event.target.value })}
              >
                <option value="">Escolha</option>
                {accounts
                  .filter((row) => row.active)
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Data do pagamento">
              <input
                className={fieldClass}
                type="date"
                required
                value={form.paid_at}
                onChange={(event) => setForm({ ...form, paid_at: event.target.value })}
              />
            </Field>
          </>
        )}
        <Field label="Nota">
          <input
            className={fieldClass}
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
          />
        </Field>
        <div className="md:col-span-3 flex flex-wrap items-center gap-3">
          <FileButton
            accept="application/pdf,image/*"
            onFile={(file) =>
              void uploadProof(file)
                .then((path) => setForm((current) => ({ ...current, attachment_path: path })))
                .catch(
                  (err: unknown) =>
                    void onChanged(err instanceof Error ? err.message : "Não enviou o arquivo."),
                )
            }
          >
            {form.attachment_path ? "Trocar comprovante" : "Anexar comprovante"}
          </FileButton>
          {form.attachment_path && (
            <span className="text-xs text-muted-foreground">Comprovante anexado.</span>
          )}
          <button className="btn-gold px-4 py-2">{form.id ? "Salvar alteração" : "Lançar"}</button>
          {form.id && (
            <button
              type="button"
              className="btn-outline-gold px-4 py-2"
              onClick={() => setForm(emptyDraft(categories, type))}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full border px-3 py-1 text-sm ${status === "abertos" ? "border-gold bg-gold/15" : "border-gold/30"}`}
          onClick={() => setStatus("abertos")}
        >
          Em aberto
        </button>
        <button
          type="button"
          className={`rounded-full border px-3 py-1 text-sm ${status === "todos" ? "border-gold bg-gold/15" : "border-gold/30"}`}
          onClick={() => setStatus("todos")}
        >
          Todos
        </button>
      </div>

      {settling && (
        <form
          className="mb-6 grid gap-3 rounded-lg border border-gold/30 bg-gold/5 p-4 md:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            void settle().catch((err: unknown) => {
              void onChanged(err instanceof Error ? err.message : "Não deu baixa.");
            });
          }}
        >
          <p className="md:col-span-3 text-sm">
            Dar baixa em <strong>{settling.description}</strong> ·{" "}
            {formatBRL(Number(settling.amount))}
          </p>
          <Field label="Conta">
            <select
              className={fieldClass}
              required
              value={settleAccount}
              onChange={(event) => setSettleAccount(event.target.value)}
            >
              {accounts
                .filter((row) => row.active)
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Data">
            <input
              className={fieldClass}
              type="date"
              required
              value={settleDate}
              onChange={(event) => setSettleDate(event.target.value)}
            />
          </Field>
          <Field label="Nota">
            <input
              className={fieldClass}
              value={settleNote}
              onChange={(event) => setSettleNote(event.target.value)}
            />
          </Field>
          <div className="md:col-span-3 flex flex-wrap gap-3">
            <FileButton
              accept="application/pdf,image/*"
              onFile={(file) =>
                void uploadProof(file)
                  .then(setSettleFile)
                  .catch(
                    (err: unknown) =>
                      void onChanged(err instanceof Error ? err.message : "Não enviou o arquivo."),
                  )
              }
            >
              {settleFile ? "Trocar comprovante" : "Anexar comprovante"}
            </FileButton>
            <button className="btn-gold px-4 py-2">Confirmar baixa</button>
            <button
              type="button"
              className="btn-outline-gold px-4 py-2"
              onClick={() => setSettling(null)}
            >
              Fechar
            </button>
          </div>
        </form>
      )}

      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Vencimento</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Status</th>
            <th>Valor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id} className="border-t border-gold/15">
              <td className="py-3">{row.due_date}</td>
              <td>
                <p>{row.description}</p>
                <p className="text-xs text-muted-foreground">
                  <OriginLink entry={row} />
                </p>
              </td>
              <td>{row.financial_categories?.name ?? "—"}</td>
              <td>
                <FinanceStatus entry={row} />
              </td>
              <td>{formatBRL(Number(row.amount))}</td>
              <td className="whitespace-nowrap text-right">
                {row.status === "pendente" && (
                  <button
                    type="button"
                    className="text-gold-deep"
                    onClick={() => {
                      setSettling(row);
                      setSettleAccount(
                        row.account_id ?? accounts.find((item) => item.active)?.id ?? "",
                      );
                      setSettleDate(new Date().toISOString().slice(0, 10));
                      setSettleNote(row.note ?? "");
                      setSettleFile(row.attachment_path);
                    }}
                  >
                    Dar baixa
                  </button>
                )}
                {row.source_type === "manual" && (
                  <>
                    <button
                      type="button"
                      className="ml-3 text-gold-deep"
                      onClick={() =>
                        setForm({
                          id: row.id,
                          description: row.description,
                          category_id: row.category_id,
                          account_id: row.account_id ?? "",
                          amount: Number(row.amount),
                          due_date: row.due_date,
                          paid_at: row.paid_at ?? new Date().toISOString().slice(0, 10),
                          note: row.note ?? "",
                          attachment_path: row.attachment_path,
                          settled: row.status === "liquidado",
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
                  </>
                )}
                {row.attachment_path && (
                  <button
                    type="button"
                    className="ml-3 text-gold-deep"
                    onClick={() => void openProof(row.attachment_path!)}
                  >
                    Comprovante
                  </button>
                )}
              </td>
            </tr>
          ))}
          {!visible.length && (
            <tr>
              <td className="py-6 text-muted-foreground" colSpan={6}>
                Nada neste filtro.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

export function PagarTab(props: Props) {
  return <PayableReceivableTab {...props} type="despesa" />;
}

export function ReceberTab(props: Props) {
  return <PayableReceivableTab {...props} type="receita" />;
}

export function LancamentosTab({ accounts, categories, entries }: FinanceData) {
  const [filter, setFilter] = useState<PeriodFilter>({ preset: "month" });
  const [type, setType] = useState<"" | FinancialEntryType>("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [query, setQuery] = useState("");
  const bounds = getPeriodDateBounds(filter);
  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (entry.status === "cancelado") return false;
      if (!isDateInBounds(entryMovementDate(entry), bounds)) return false;
      if (type && entry.type !== type) return false;
      if (accountId && entry.account_id !== accountId) return false;
      if (categoryId && entry.category_id !== categoryId) return false;
      if (text && !`${entry.description} ${entry.note ?? ""}`.toLowerCase().includes(text))
        return false;
      return true;
    });
  }, [entries, bounds, type, accountId, categoryId, query]);

  const exportRows = () => {
    downloadCsv(
      "lancamentos-js-aromas.csv",
      ["Data", "Tipo", "Status", "Descrição", "Categoria", "Conta", "Valor", "Origem"],
      visible.map((row) => [
        entryMovementDate(row),
        entryTypeLabel[row.type],
        entryStatusLabel[computeEntryStatus(row)],
        row.description,
        row.financial_categories?.name ?? "",
        row.financial_accounts?.name ?? "",
        Number(row.amount).toFixed(2).replace(".", ","),
        sourceTypeLabel[row.source_type],
      ]),
    );
  };

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Extrato único. Pedido, compra, gasto e o que você lançar na mão.
      </p>
      <PeriodBar filter={filter} onChange={setFilter} />
      <div className="mb-6 grid gap-3 md:grid-cols-4">
        <input
          className={fieldClass}
          placeholder="Buscar descrição"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          className={fieldClass}
          value={type}
          onChange={(event) => setType(event.target.value as "" | FinancialEntryType)}
        >
          <option value="">Tipo</option>
          <option value="receita">Receita</option>
          <option value="despesa">Despesa</option>
        </select>
        <select
          className={fieldClass}
          value={accountId}
          onChange={(event) => setAccountId(event.target.value)}
        >
          <option value="">Conta</option>
          {accounts.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
        <select
          className={fieldClass}
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          <option value="">Categoria</option>
          {categories.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className="btn-outline-gold mb-4 px-4 py-2" onClick={exportRows}>
        Exportar CSV
      </button>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="py-2">Data</th>
            <th>Descrição</th>
            <th>Tipo</th>
            <th>Status</th>
            <th>Conta</th>
            <th>Valor</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id} className="border-t border-gold/15">
              <td className="py-3">{entryMovementDate(row)}</td>
              <td>
                <p>{row.description}</p>
                <p className="text-xs text-muted-foreground">
                  {row.financial_categories?.name ?? "—"} · <OriginLink entry={row} />
                </p>
              </td>
              <td>{entryTypeLabel[row.type]}</td>
              <td>
                <FinanceStatus entry={row} />
              </td>
              <td>{row.financial_accounts?.name ?? "—"}</td>
              <td>{formatBRL(Number(row.amount))}</td>
            </tr>
          ))}
          {!visible.length && (
            <tr>
              <td className="py-6 text-muted-foreground" colSpan={6}>
                Nenhum lançamento neste filtro.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

export function RelatoriosTab({ accounts, categories, entries }: FinanceData) {
  const [filter, setFilter] = useState<PeriodFilter>({ preset: "month" });
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const bounds = getPeriodDateBounds(filter);
  const dre = useMemo(
    () => buildSimpleDRE(entries, categories, bounds),
    [entries, categories, bounds],
  );
  const overdue = useMemo(() => buildOverdueReport(entries), [entries]);
  const account = accounts.find((row) => row.id === accountId) ?? accounts[0];
  const statement = useMemo(
    () =>
      account
        ? buildAccountStatement(account, entries, bounds)
        : { rows: [], startBalance: 0, endBalance: 0 },
    [account, entries, bounds],
  );

  return (
    <section className="space-y-10">
      <PeriodBar filter={filter} onChange={setFilter} />

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">DRE simplificado</h2>
            <p className="text-sm text-muted-foreground">
              Receita e despesa liquidadas no período, por categoria.
            </p>
          </div>
          <button
            type="button"
            className="btn-outline-gold px-4 py-2"
            onClick={() =>
              downloadCsv(
                "dre-js-aromas.csv",
                ["Categoria", "Tipo", "Valor"],
                dre.lines.map((line) => [
                  line.categoryName,
                  entryTypeLabel[line.type],
                  line.amount.toFixed(2).replace(".", ","),
                ]),
              )
            }
          >
            Exportar DRE
          </button>
        </div>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Card label="Receita" value={<Money value={dre.receita} />} />
          <Card label="Despesa" value={<Money value={dre.despesa} />} />
          <Card label="Resultado" value={<Money value={dre.resultado} />} />
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Categoria</th>
              <th>Tipo</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {dre.lines.map((line) => (
              <tr key={line.categoryId} className="border-t border-gold/15">
                <td className="py-3">{line.categoryName}</td>
                <td>{entryTypeLabel[line.type]}</td>
                <td>{formatBRL(line.amount)}</td>
              </tr>
            ))}
            {!dre.lines.length && (
              <tr>
                <td className="py-6 text-muted-foreground" colSpan={3}>
                  Sem movimento liquidado neste período.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">Extrato da conta</h2>
            <p className="text-sm text-muted-foreground">Movimento liquidado, com saldo corrido.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <select
              className={fieldClass}
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
            >
              {accounts.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-outline-gold px-4 py-2"
              onClick={() =>
                downloadCsv(
                  `extrato-${account?.slug ?? "conta"}.csv`,
                  ["Data", "Descrição", "Entrada", "Saída", "Saldo"],
                  statement.rows.map((row) => [
                    row.date,
                    row.description,
                    row.inflow ? row.inflow.toFixed(2).replace(".", ",") : "",
                    row.outflow ? row.outflow.toFixed(2).replace(".", ",") : "",
                    row.balance.toFixed(2).replace(".", ","),
                  ]),
                )
              }
            >
              Exportar extrato
            </button>
          </div>
        </div>
        <p className="mb-3 text-sm">
          Saldo inicial: <Money value={statement.startBalance} /> · Saldo final:{" "}
          <Money value={statement.endBalance} />
        </p>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Data</th>
              <th>Descrição</th>
              <th>Entrada</th>
              <th>Saída</th>
              <th>Saldo</th>
            </tr>
          </thead>
          <tbody>
            {statement.rows.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">{row.date}</td>
                <td>{row.description}</td>
                <td>{row.inflow ? formatBRL(row.inflow) : "—"}</td>
                <td>{row.outflow ? formatBRL(row.outflow) : "—"}</td>
                <td>{formatBRL(row.balance)}</td>
              </tr>
            ))}
            {!statement.rows.length && (
              <tr>
                <td className="py-6 text-muted-foreground" colSpan={5}>
                  Sem movimento nesta conta no período.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">Inadimplência</h2>
            <p className="text-sm text-muted-foreground">O que venceu e ainda não foi baixado.</p>
          </div>
          <button
            type="button"
            className="btn-outline-gold px-4 py-2"
            onClick={() =>
              downloadCsv(
                "inadimplencia-js-aromas.csv",
                ["Vencimento", "Tipo", "Descrição", "Valor"],
                overdue.map((row) => [
                  row.due_date,
                  entryTypeLabel[row.type],
                  row.description,
                  Number(row.amount).toFixed(2).replace(".", ","),
                ]),
              )
            }
          >
            Exportar atrasados
          </button>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Vencimento</th>
              <th>Descrição</th>
              <th>Tipo</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {overdue.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">{row.due_date}</td>
                <td>{row.description}</td>
                <td>{entryTypeLabel[row.type]}</td>
                <td>{formatBRL(Number(row.amount))}</td>
              </tr>
            ))}
            {!overdue.length && (
              <tr>
                <td className="py-6 text-muted-foreground" colSpan={4}>
                  Nada atrasado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ConfigTab({ accounts, categories, onChanged }: Props) {
  const [accountForm, setAccountForm] = useState<FinancialAccountInput>({
    name: "",
    kind: "banco",
    opening_balance: 0,
    active: true,
  });
  const [categoryForm, setCategoryForm] = useState<FinancialCategoryInput>({
    name: "",
    type: "despesa",
    active: true,
    sort_order: 100,
  });

  return (
    <section className="grid gap-10 lg:grid-cols-2">
      <div>
        <h2 className="font-serif text-2xl">Contas financeiras</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Caderninho, não caixa da loja. Cadastrar Nubank aqui não liga o banco nem recebe
          pagamento. Cliente paga na vitrine pelo Mercado Pago. Para o dinheiro do Nubank, clique em
          Editar na conta Banco, troque o nome se quiser e coloque o saldo que está no app. Não crie
          uma conta nova.
        </p>
        <form
          className="grid gap-3 rounded-lg border border-gold/20 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveFinancialAccount({ data: accountForm })
              .then(async () => {
                setAccountForm({ name: "", kind: "banco", opening_balance: 0, active: true });
                await onChanged("Conta salva.");
              })
              .catch((err: unknown) =>
                onChanged(err instanceof Error ? err.message : "Não salvou a conta."),
              );
          }}
        >
          <Field label="Nome">
            <input
              className={fieldClass}
              required
              value={accountForm.name}
              onChange={(event) => setAccountForm({ ...accountForm, name: event.target.value })}
            />
          </Field>
          <Field label="Tipo">
            <select
              className={fieldClass}
              value={accountForm.kind}
              onChange={(event) =>
                setAccountForm({ ...accountForm, kind: event.target.value as FinancialAccountKind })
              }
            >
              {Object.entries(accountKindLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Saldo inicial (o que já tinha no banco, não o checkout)">
            <MoneyInput
              value={accountForm.opening_balance}
              onChange={(next) => setAccountForm({ ...accountForm, opening_balance: next ?? 0 })}
            />
          </Field>
          <p className="text-xs text-muted-foreground">
            É o valor que vocês copiam do app (Nubank, etc.). O sistema não atualiza sozinho quando
            cai Pix ou venda.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={accountForm.active}
              onChange={(event) => setAccountForm({ ...accountForm, active: event.target.checked })}
            />{" "}
            Ativa
          </label>
          <div className="flex gap-2">
            <button className="btn-gold px-4 py-2">
              {accountForm.id ? "Atualizar conta" : "Criar conta"}
            </button>
            {accountForm.id && (
              <button
                type="button"
                className="btn-outline-gold px-4 py-2"
                onClick={() =>
                  setAccountForm({ name: "", kind: "banco", opening_balance: 0, active: true })
                }
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Nome</th>
              <th>Tipo</th>
              <th>Saldo inicial</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {accounts.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">
                  {row.name}
                  {!row.active ? " · inativa" : ""}
                </td>
                <td>{accountKindLabel[row.kind]}</td>
                <td>{formatBRL(Number(row.opening_balance))}</td>
                <td className="whitespace-nowrap text-right">
                  <button
                    type="button"
                    className="text-gold-deep"
                    onClick={() =>
                      setAccountForm({
                        id: row.id,
                        name: row.name,
                        kind: row.kind,
                        opening_balance: Number(row.opening_balance),
                        active: row.active,
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="ml-3 text-rose-700"
                    onClick={() => {
                      if (!window.confirm(`Apagar a conta “${row.name}”?`)) return;
                      void deleteFinancialAccount({ data: row.id })
                        .then(() => onChanged("Conta apagada."))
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
      </div>

      <div>
        <h2 className="font-serif text-2xl">Categorias</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Plano de contas simples. Pedido usa Vendas; compra de insumo, Insumos.
        </p>
        <form
          className="grid gap-3 rounded-lg border border-gold/20 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveFinancialCategory({ data: categoryForm })
              .then(async () => {
                setCategoryForm({ name: "", type: "despesa", active: true, sort_order: 100 });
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
          <Field label="Tipo">
            <select
              className={fieldClass}
              value={categoryForm.type}
              disabled={Boolean(categoryForm.id)}
              onChange={(event) =>
                setCategoryForm({ ...categoryForm, type: event.target.value as FinancialEntryType })
              }
            >
              <option value="receita">Receita</option>
              <option value="despesa">Despesa</option>
            </select>
          </Field>
          <Field label="Ordem">
            <input
              className={fieldClass}
              type="number"
              value={categoryForm.sort_order}
              onChange={(event) =>
                setCategoryForm({ ...categoryForm, sort_order: Number(event.target.value) })
              }
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={categoryForm.active}
              onChange={(event) =>
                setCategoryForm({ ...categoryForm, active: event.target.checked })
              }
            />{" "}
            Ativa
          </label>
          <div className="flex gap-2">
            <button className="btn-gold px-4 py-2">
              {categoryForm.id ? "Atualizar categoria" : "Criar categoria"}
            </button>
            {categoryForm.id && (
              <button
                type="button"
                className="btn-outline-gold px-4 py-2"
                onClick={() =>
                  setCategoryForm({ name: "", type: "despesa", active: true, sort_order: 100 })
                }
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="py-2">Nome</th>
              <th>Tipo</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {categories.map((row) => (
              <tr key={row.id} className="border-t border-gold/15">
                <td className="py-3">
                  {row.name}
                  {!row.active ? " · inativa" : ""}
                </td>
                <td>{entryTypeLabel[row.type]}</td>
                <td className="whitespace-nowrap text-right">
                  <button
                    type="button"
                    className="text-gold-deep"
                    onClick={() =>
                      setCategoryForm({
                        id: row.id,
                        name: row.name,
                        type: row.type,
                        active: row.active,
                        sort_order: row.sort_order,
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="ml-3 text-rose-700"
                    onClick={() => {
                      if (!window.confirm(`Apagar a categoria “${row.name}”?`)) return;
                      void deleteFinancialCategory({ data: row.id })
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
      </div>
    </section>
  );
}
