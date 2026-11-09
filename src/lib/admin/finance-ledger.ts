import type { PeriodFilter } from "@/lib/admin/period";
import type {
  FinancialAccount,
  FinancialCategory,
  FinancialEntry,
  FinancialEntryStatus,
  FinancialEntryType,
} from "@/lib/admin/types";

export type DisplayStatus = FinancialEntryStatus | "atrasado";

export type DateBounds = { start: string | null; end: string | null };

export const accountKindLabel = {
  caixa: "Caixa",
  banco: "Banco",
  carteira_digital: "Carteira digital",
} as const;

export const entryTypeLabel: Record<FinancialEntryType, string> = {
  receita: "Receita",
  despesa: "Despesa",
};

export const entryStatusLabel: Record<DisplayStatus, string> = {
  pendente: "Pendente",
  liquidado: "Liquidado",
  cancelado: "Cancelado",
  atrasado: "Atrasado",
};

export const sourceTypeLabel = {
  pedido: "Pedido",
  compra: "Compra",
  gasto: "Gasto",
  manual: "Avulso",
} as const;

export const FINANCE_TABS = [
  "fluxo",
  "pagar",
  "receber",
  "lancamentos",
  "relatorios",
  "config",
] as const;

export type FinanceTab = (typeof FINANCE_TABS)[number];

export function isFinanceTab(value: unknown): value is FinanceTab {
  return typeof value === "string" && (FINANCE_TABS as readonly string[]).includes(value);
}

function localYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayDateString(reference = new Date()) {
  return localYmd(reference);
}

export function getPeriodDateBounds(filter: PeriodFilter, referenceDate = new Date()): DateBounds {
  if (filter.preset === "custom") {
    if (!filter.customStart || !filter.customEnd) return { start: null, end: null };
    return filter.customStart <= filter.customEnd
      ? { start: filter.customStart, end: filter.customEnd }
      : { start: filter.customEnd, end: filter.customStart };
  }

  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const start = new Date(end);
  if (filter.preset === "week") {
    const weekday = start.getDay();
    start.setDate(start.getDate() - (weekday === 0 ? 6 : weekday - 1));
  } else if (filter.preset === "month") {
    start.setDate(1);
  } else if (filter.preset === "last7") {
    start.setDate(start.getDate() - 6);
  }

  return { start: localYmd(start), end: localYmd(end) };
}

export function isDateInBounds(ymd: string, bounds: DateBounds) {
  if (!bounds.start && !bounds.end) return true;
  if (bounds.start && ymd < bounds.start) return false;
  if (bounds.end && ymd > bounds.end) return false;
  return true;
}

export function computeEntryStatus(
  entry: { status: FinancialEntryStatus; due_date: string },
  today = todayDateString(),
): DisplayStatus {
  if (entry.status === "pendente" && entry.due_date < today) return "atrasado";
  return entry.status;
}

export function entryMovementDate(entry: {
  status: FinancialEntryStatus;
  due_date: string;
  paid_at: string | null;
}) {
  return entry.status === "liquidado" && entry.paid_at ? entry.paid_at : entry.due_date;
}

export type CashFlowAccountSummary = {
  accountId: string | null;
  accountName: string;
  openingBalance: number;
  startBalance: number;
  inflows: number;
  outflows: number;
  pendingInflows: number;
  pendingOutflows: number;
  realizedBalance: number;
  forecastBalance: number;
};

type LedgerEntry = Pick<
  FinancialEntry,
  "type" | "status" | "amount" | "account_id" | "due_date" | "paid_at"
>;

function emptySummary(
  accountId: string | null,
  accountName: string,
  openingBalance: number,
): CashFlowAccountSummary {
  return {
    accountId,
    accountName,
    openingBalance,
    startBalance: openingBalance,
    inflows: 0,
    outflows: 0,
    pendingInflows: 0,
    pendingOutflows: 0,
    realizedBalance: openingBalance,
    forecastBalance: openingBalance,
  };
}

function addMovement(
  summary: CashFlowAccountSummary,
  type: FinancialEntryType,
  amount: number,
  pending: boolean,
) {
  if (pending) {
    if (type === "receita") summary.pendingInflows += amount;
    else summary.pendingOutflows += amount;
    return;
  }
  if (type === "receita") summary.inflows += amount;
  else summary.outflows += amount;
}

function finalizeSummary(summary: CashFlowAccountSummary) {
  summary.realizedBalance = summary.startBalance + summary.inflows - summary.outflows;
  summary.forecastBalance =
    summary.realizedBalance + summary.pendingInflows - summary.pendingOutflows;
  return summary;
}

export function summarizeCashFlow(
  accounts: Pick<FinancialAccount, "id" | "name" | "opening_balance">[],
  entries: LedgerEntry[],
  bounds: DateBounds,
): { accounts: CashFlowAccountSummary[]; totals: CashFlowAccountSummary } {
  const byAccount = new Map<string | null, CashFlowAccountSummary>();
  for (const account of accounts) {
    byAccount.set(
      account.id,
      emptySummary(account.id, account.name, Number(account.opening_balance)),
    );
  }
  byAccount.set(null, emptySummary(null, "Sem conta", 0));

  for (const entry of entries) {
    if (entry.status === "cancelado") continue;
    const summary = byAccount.get(entry.account_id) ?? byAccount.get(null);
    if (!summary) continue;
    const amount = Number(entry.amount);
    if (entry.status === "liquidado") {
      const paid = entry.paid_at ?? entry.due_date;
      if (bounds.start && paid < bounds.start) {
        summary.startBalance += entry.type === "receita" ? amount : -amount;
        continue;
      }
      if (isDateInBounds(paid, bounds)) addMovement(summary, entry.type, amount, false);
      continue;
    }
    if (isDateInBounds(entry.due_date, bounds)) addMovement(summary, entry.type, amount, true);
  }

  const rows = [...byAccount.values()]
    .filter(
      (row) =>
        row.accountId !== null ||
        row.inflows ||
        row.outflows ||
        row.pendingInflows ||
        row.pendingOutflows ||
        row.startBalance,
    )
    .map(finalizeSummary);

  const totals = emptySummary(
    "all",
    "Todas as contas",
    rows.reduce((sum, row) => sum + row.openingBalance, 0),
  );
  totals.startBalance = rows.reduce((sum, row) => sum + row.startBalance, 0);
  totals.inflows = rows.reduce((sum, row) => sum + row.inflows, 0);
  totals.outflows = rows.reduce((sum, row) => sum + row.outflows, 0);
  totals.pendingInflows = rows.reduce((sum, row) => sum + row.pendingInflows, 0);
  totals.pendingOutflows = rows.reduce((sum, row) => sum + row.pendingOutflows, 0);
  finalizeSummary(totals);

  return { accounts: rows.filter((row) => row.accountId !== "all"), totals };
}

export type DreLine = {
  categoryId: string;
  categoryName: string;
  type: FinancialEntryType;
  amount: number;
};

export type DreSummary = {
  receita: number;
  despesa: number;
  resultado: number;
  lines: DreLine[];
};

export function buildSimpleDRE(
  entries: Array<
    Pick<FinancialEntry, "type" | "status" | "amount" | "category_id" | "paid_at" | "due_date">
  >,
  categories: Pick<FinancialCategory, "id" | "name" | "type" | "sort_order">[],
  bounds: DateBounds,
): DreSummary {
  const grouped = new Map<string, number>();
  for (const entry of entries) {
    if (entry.status !== "liquidado") continue;
    const date = entry.paid_at ?? entry.due_date;
    if (!isDateInBounds(date, bounds)) continue;
    grouped.set(entry.category_id, (grouped.get(entry.category_id) ?? 0) + Number(entry.amount));
  }

  const lines = categories
    .map((category) => ({
      categoryId: category.id,
      categoryName: category.name,
      type: category.type,
      amount: grouped.get(category.id) ?? 0,
    }))
    .filter((line) => line.amount > 0)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === "receita" ? -1 : 1;
      return a.categoryName.localeCompare(b.categoryName, "pt-BR");
    });

  const receita = lines
    .filter((line) => line.type === "receita")
    .reduce((sum, line) => sum + line.amount, 0);
  const despesa = lines
    .filter((line) => line.type === "despesa")
    .reduce((sum, line) => sum + line.amount, 0);
  return { receita, despesa, resultado: receita - despesa, lines };
}

export function buildOverdueReport<T extends { status: FinancialEntryStatus; due_date: string }>(
  entries: T[],
  today = todayDateString(),
) {
  return entries
    .filter((entry) => computeEntryStatus(entry, today) === "atrasado")
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

export type StatementRow = {
  id: string;
  date: string;
  description: string;
  inflow: number;
  outflow: number;
  balance: number;
};

export function buildAccountStatement(
  account: Pick<FinancialAccount, "id" | "name" | "opening_balance">,
  entries: Array<
    Pick<
      FinancialEntry,
      "id" | "type" | "status" | "amount" | "account_id" | "description" | "paid_at" | "due_date"
    >
  >,
  bounds: DateBounds,
): { rows: StatementRow[]; startBalance: number; endBalance: number } {
  const relevant = entries.filter(
    (entry) => entry.account_id === account.id && entry.status === "liquidado",
  );
  let startBalance = Number(account.opening_balance);
  const inPeriod: typeof relevant = [];
  for (const entry of relevant) {
    const date = entry.paid_at ?? entry.due_date;
    const signed = entry.type === "receita" ? Number(entry.amount) : -Number(entry.amount);
    if (bounds.start && date < bounds.start) {
      startBalance += signed;
      continue;
    }
    if (isDateInBounds(date, bounds)) inPeriod.push(entry);
  }

  inPeriod.sort((a, b) => {
    const dateA = a.paid_at ?? a.due_date;
    const dateB = b.paid_at ?? b.due_date;
    return dateA.localeCompare(dateB) || a.description.localeCompare(b.description, "pt-BR");
  });

  let balance = startBalance;
  const rows = inPeriod.map((entry) => {
    const amount = Number(entry.amount);
    const inflow = entry.type === "receita" ? amount : 0;
    const outflow = entry.type === "despesa" ? amount : 0;
    balance += inflow - outflow;
    return {
      id: entry.id,
      date: entry.paid_at ?? entry.due_date,
      description: entry.description,
      inflow,
      outflow,
      balance,
    };
  });

  return { rows, startBalance, endBalance: balance };
}

export function slugifyFinanceName(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return slug || "item";
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
) {
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [headers, ...rows].map((row) => row.map(escape).join(";")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
