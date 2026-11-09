import { describe, expect, it } from "vitest";
import {
  buildAccountStatement,
  buildOverdueReport,
  buildSimpleDRE,
  computeEntryStatus,
  getPeriodDateBounds,
  isDateInBounds,
  slugifyFinanceName,
  summarizeCashFlow,
} from "@/lib/admin/finance-ledger";
import type { FinancialAccount, FinancialCategory, FinancialEntry } from "@/lib/admin/types";

const accounts: FinancialAccount[] = [
  {
    id: "mp",
    name: "Mercado Pago",
    slug: "mercado_pago",
    kind: "carteira_digital",
    opening_balance: 100,
    active: true,
    created_at: "2026-01-01",
  },
  {
    id: "banco",
    name: "Banco",
    slug: "banco",
    kind: "banco",
    opening_balance: 50,
    active: true,
    created_at: "2026-01-01",
  },
];

const categories: FinancialCategory[] = [
  { id: "vendas", name: "Vendas", slug: "vendas", type: "receita", active: true, sort_order: 10 },
  {
    id: "insumos",
    name: "Insumos",
    slug: "insumos",
    type: "despesa",
    active: true,
    sort_order: 40,
  },
  {
    id: "aluguel",
    name: "Aluguel",
    slug: "aluguel",
    type: "despesa",
    active: true,
    sort_order: 50,
  },
];

function entry(
  partial: Partial<FinancialEntry> & Pick<FinancialEntry, "id" | "type" | "amount">,
): FinancialEntry {
  return {
    status: "liquidado",
    description: partial.description ?? partial.id,
    category_id: partial.category_id ?? "vendas",
    account_id: partial.account_id ?? "mp",
    due_date: partial.due_date ?? "2026-11-05",
    paid_at: partial.paid_at ?? "2026-11-05",
    source_type: partial.source_type ?? "manual",
    source_id: partial.source_id ?? partial.id,
    note: null,
    attachment_path: null,
    created_at: "2026-11-05T12:00:00.000Z",
    updated_at: "2026-11-05T12:00:00.000Z",
    ...partial,
  };
}

describe("status e período", () => {
  it("marca pendente vencido como atrasado", () => {
    expect(computeEntryStatus({ status: "pendente", due_date: "2026-11-01" }, "2026-11-09")).toBe(
      "atrasado",
    );
    expect(computeEntryStatus({ status: "pendente", due_date: "2026-11-09" }, "2026-11-09")).toBe(
      "pendente",
    );
    expect(computeEntryStatus({ status: "liquidado", due_date: "2026-11-01" }, "2026-11-09")).toBe(
      "liquidado",
    );
  });

  it("calcula o mês corrente em data local", () => {
    const bounds = getPeriodDateBounds({ preset: "month" }, new Date(2026, 10, 9));
    expect(bounds).toEqual({ start: "2026-11-01", end: "2026-11-09" });
    expect(isDateInBounds("2026-11-01", bounds)).toBe(true);
    expect(isDateInBounds("2026-10-31", bounds)).toBe(false);
  });

  it("gera slug simples para conta nova", () => {
    expect(slugifyFinanceName("Nubank PJ")).toBe("nubank_pj");
    expect(slugifyFinanceName("  ")).toBe("item");
  });
});

describe("fluxo de caixa", () => {
  it("separa saldo inicial, realizado e previsto por conta", () => {
    const { accounts: rows, totals } = summarizeCashFlow(
      accounts,
      [
        entry({
          id: "antes",
          type: "receita",
          amount: 80,
          paid_at: "2026-10-20",
          due_date: "2026-10-20",
        }),
        entry({
          id: "venda",
          type: "receita",
          amount: 200,
          paid_at: "2026-11-05",
          due_date: "2026-11-05",
        }),
        entry({
          id: "cera",
          type: "despesa",
          amount: 40,
          account_id: "banco",
          category_id: "insumos",
          paid_at: "2026-11-06",
          due_date: "2026-11-06",
        }),
        entry({
          id: "receber",
          type: "receita",
          amount: 30,
          status: "pendente",
          paid_at: null,
          due_date: "2026-11-12",
        }),
        entry({
          id: "aluguel",
          type: "despesa",
          amount: 15,
          account_id: "banco",
          category_id: "aluguel",
          status: "pendente",
          paid_at: null,
          due_date: "2026-11-20",
        }),
        entry({
          id: "cancelado",
          type: "receita",
          amount: 999,
          status: "cancelado",
          paid_at: null,
        }),
      ],
      { start: "2026-11-01", end: "2026-11-30" },
    );

    const mp = rows.find((row) => row.accountId === "mp");
    const banco = rows.find((row) => row.accountId === "banco");
    expect(mp?.startBalance).toBe(180);
    expect(mp?.inflows).toBe(200);
    expect(mp?.pendingInflows).toBe(30);
    expect(mp?.realizedBalance).toBe(380);
    expect(mp?.forecastBalance).toBe(410);
    expect(banco?.outflows).toBe(40);
    expect(banco?.pendingOutflows).toBe(15);
    expect(banco?.realizedBalance).toBe(10);
    expect(totals.inflows).toBe(200);
    expect(totals.outflows).toBe(40);
    expect(totals.pendingInflows).toBe(30);
  });
});

describe("relatórios", () => {
  it("monta DRE simplificado só com o liquidado do período", () => {
    const dre = buildSimpleDRE(
      [
        entry({
          id: "v1",
          type: "receita",
          amount: 300,
          category_id: "vendas",
          paid_at: "2026-11-02",
        }),
        entry({
          id: "c1",
          type: "despesa",
          amount: 70,
          category_id: "insumos",
          paid_at: "2026-11-03",
        }),
        entry({
          id: "fora",
          type: "receita",
          amount: 50,
          category_id: "vendas",
          paid_at: "2026-10-02",
        }),
        entry({
          id: "pend",
          type: "despesa",
          amount: 20,
          category_id: "aluguel",
          status: "pendente",
          paid_at: null,
        }),
      ],
      categories,
      { start: "2026-11-01", end: "2026-11-30" },
    );
    expect(dre.receita).toBe(300);
    expect(dre.despesa).toBe(70);
    expect(dre.resultado).toBe(230);
    expect(dre.lines.map((line) => line.categoryName)).toEqual(["Vendas", "Insumos"]);
  });

  it("lista só o que venceu e segue pendente", () => {
    const overdue = buildOverdueReport(
      [
        entry({
          id: "ok",
          type: "despesa",
          amount: 10,
          status: "pendente",
          due_date: "2026-11-10",
          paid_at: null,
        }),
        entry({
          id: "atrasado",
          type: "despesa",
          amount: 25,
          status: "pendente",
          due_date: "2026-11-01",
          paid_at: null,
        }),
        entry({
          id: "pago",
          type: "despesa",
          amount: 25,
          status: "liquidado",
          due_date: "2026-11-01",
        }),
      ],
      "2026-11-09",
    );
    expect(overdue.map((row) => row.id)).toEqual(["atrasado"]);
  });

  it("monta extrato com saldo corrido", () => {
    const statement = buildAccountStatement(
      accounts[0],
      [
        entry({
          id: "antes",
          type: "receita",
          amount: 20,
          paid_at: "2026-10-15",
          due_date: "2026-10-15",
        }),
        entry({
          id: "entrada",
          type: "receita",
          amount: 50,
          paid_at: "2026-11-02",
          due_date: "2026-11-02",
        }),
        entry({
          id: "saida",
          type: "despesa",
          amount: 10,
          paid_at: "2026-11-04",
          due_date: "2026-11-04",
          category_id: "insumos",
        }),
      ],
      { start: "2026-11-01", end: "2026-11-30" },
    );
    expect(statement.startBalance).toBe(120);
    expect(statement.rows).toHaveLength(2);
    expect(statement.rows[0]?.balance).toBe(170);
    expect(statement.rows[1]?.balance).toBe(160);
    expect(statement.endBalance).toBe(160);
  });
});
