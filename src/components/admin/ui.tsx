import { Link, useRouterState } from "@tanstack/react-router";
import { useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { formatPercent, getMarginTier } from "@/lib/admin/finance";
import { formatMoneyField, parseMoneyField } from "@/lib/admin/money";
import { quoteStatusLabel, type QuoteStatus } from "@/lib/admin/quote";
import { formatBRL } from "@/data/mock";
import { orderStatusLabel } from "@/lib/site";

export const fieldClass =
  "w-full rounded-md border border-gold/30 bg-background px-3 py-2 text-sm outline-none focus:border-gold";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

type MoneyInputProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  allowEmpty?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange">;

export function MoneyInput({
  value,
  onChange,
  allowEmpty = false,
  className = fieldClass,
  onFocus,
  onBlur,
  ...rest
}: MoneyInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const shown = focused ? draft : value == null ? "" : formatMoneyField(value);

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        R$
      </span>
      <input
        {...rest}
        inputMode="decimal"
        className={`${className} pl-10`}
        value={shown}
        onFocus={(event) => {
          setFocused(true);
          setDraft(value == null ? "" : formatMoneyField(value));
          event.target.select();
          onFocus?.(event);
        }}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          const parsed = parseMoneyField(raw);
          if (parsed == null) {
            onChange(allowEmpty || raw.trim() === "" ? (allowEmpty ? null : 0) : value);
            return;
          }
          onChange(parsed);
        }}
        onBlur={(event) => {
          setFocused(false);
          if (value != null) setDraft(formatMoneyField(value));
          onBlur?.(event);
        }}
      />
    </div>
  );
}

export function FileButton({
  accept = "image/*",
  onFile,
  children = "Escolher arquivo",
}: {
  accept?: string;
  onFile: (file: File) => void;
  children?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className="btn-outline-gold px-4 py-2"
        onClick={() => input.current?.click()}
      >
        {children}
      </button>
    </div>
  );
}

export function MarginBadge({ margin }: { margin: number }) {
  const tier = getMarginTier(margin);
  const tone =
    tier === "high"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
      : tier === "medium"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-700"
        : "border-rose-500/30 bg-rose-500/10 text-rose-700";
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tone}`}>
      {formatPercent(margin)}
    </span>
  );
}

export function Money({ value }: { value: number }) {
  return <span>{formatBRL(value)}</span>;
}

const links = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/pedidos", label: "Pedidos" },
  { to: "/admin/orcamentos", label: "Orçamentos" },
  { to: "/admin/produtos", label: "Produtos" },
  { to: "/admin/insumos", label: "Insumos" },
  { to: "/admin/compras", label: "Compras e gastos" },
  { to: "/admin/financeiro", label: "Financeiro" },
  { to: "/admin/cupons", label: "Cupons" },
  { to: "/admin/conteudo", label: "Conteúdo" },
  { to: "/admin/links", label: "Página de Links" },
  { to: "/admin/config", label: "Configurações" },
] as const;

export function AdminShell({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <div className="min-h-screen bg-ivory text-cafe">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-gold/25 bg-card px-5 py-6 md:block">
        <p className="eyebrow">JS Aromas</p>
        <p className="mt-2 font-serif text-2xl">Painel</p>
        <nav className="mt-8 space-y-1 text-sm">
          {links.map((link) => {
            const active =
              link.to === "/admin" ? pathname === "/admin" : pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`block rounded-md px-3 py-2 ${active ? "bg-gold/15 text-gold-deep" : "hover:bg-nude/50"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <Link
          to="/"
          className="mt-10 block text-xs uppercase tracking-[0.18em] text-muted-foreground hover:text-gold-deep"
        >
          Voltar à loja
        </Link>
      </aside>
      <div className="md:pl-60">
        <header className="flex items-center justify-between border-b border-gold/20 px-6 py-4">
          <div>
            <p className="eyebrow md:hidden">Painel</p>
            <h1 className="font-serif text-3xl">{title}</h1>
          </div>
          {actions}
        </header>
        <nav className="flex gap-3 overflow-x-auto border-b border-gold/15 px-6 py-3 text-sm md:hidden">
          {links.map((link) => (
            <Link key={link.to} to={link.to} className="whitespace-nowrap text-gold-deep">
              {link.label}
            </Link>
          ))}
        </nav>
        <main className="px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    aguardando_pagamento: "bg-amber-100 text-amber-800",
    pago: "bg-emerald-100 text-emerald-800",
    em_separacao: "bg-sky-100 text-sky-800",
    enviado: "bg-indigo-100 text-indigo-800",
    entregue: "bg-cafe/10 text-cafe",
    cancelado: "bg-rose-100 text-rose-800",
    rascunho: "bg-muted text-cafe",
    aceito: "bg-emerald-100 text-emerald-800",
    convertido: "bg-gold/20 text-gold-deep",
    recusado: "bg-rose-100 text-rose-800",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ${map[status] ?? "bg-muted"}`}>
      {quoteStatusLabel[status as QuoteStatus] ??
        orderStatusLabel[status] ??
        status.replaceAll("_", " ")}
    </span>
  );
}
