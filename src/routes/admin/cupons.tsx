import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell, Field, MoneyInput, fieldClass } from "@/components/admin/ui";
import { loadCoupons, saveCoupon, type CouponInput } from "@/lib/admin/api";
import type { Coupon } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/cupons")({
  loader: () => loadCoupons(),
  head: () => ({ meta: [{ title: "Cupons — Admin JS Aromas" }] }),
  component: Cupons,
});

const empty: CouponInput = {
  code: "",
  kind: "percentual",
  value: 10,
  min_subtotal: 0,
  starts_at: null,
  ends_at: null,
  max_uses: null,
  active: true,
};

function Cupons() {
  const initial = Route.useLoaderData();
  const [coupons, setCoupons] = useState(initial);
  const [form, setForm] = useState<CouponInput>(empty);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <AdminShell title="Cupons">
      <form
        className="grid gap-3 rounded-lg border border-gold/20 p-4 md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          void saveCoupon({ data: form }).then(async () => {
            setCoupons(await loadCoupons());
            setForm(empty);
            setMessage("Cupom salvo.");
          }).catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Não salvou."));
        }}
      >
        <Field label="Código"><input className={fieldClass} required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} /></Field>
        <Field label="Tipo">
          <select className={fieldClass} value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as Coupon["kind"] })}>
            <option value="percentual">Percentual</option>
            <option value="valor_fixo">Valor fixo</option>
            <option value="frete_gratis">Frete grátis</option>
          </select>
        </Field>
        {form.kind === "valor_fixo" ? (
          <Field label="Valor">
            <MoneyInput value={form.value} onChange={(next) => setForm({ ...form, value: next ?? 0 })} />
          </Field>
        ) : (
          <Field label="Valor">
            <input className={fieldClass} type="number" min={0} value={form.value} onChange={(event) => setForm({ ...form, value: Number(event.target.value) })} disabled={form.kind === "frete_gratis"} />
          </Field>
        )}
        <Field label="Pedido mínimo"><MoneyInput value={form.min_subtotal} onChange={(next) => setForm({ ...form, min_subtotal: next ?? 0 })} /></Field>
        <Field label="Início"><input className={fieldClass} type="datetime-local" value={form.starts_at ?? ""} onChange={(event) => setForm({ ...form, starts_at: event.target.value || null })} /></Field>
        <Field label="Fim"><input className={fieldClass} type="datetime-local" value={form.ends_at ?? ""} onChange={(event) => setForm({ ...form, ends_at: event.target.value || null })} /></Field>
        <Field label="Limite de usos"><input className={fieldClass} type="number" min={0} value={form.max_uses ?? ""} onChange={(event) => setForm({ ...form, max_uses: event.target.value ? Number(event.target.value) : null })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Ativo</label>
        <button className="btn-gold px-4 py-2">{form.id ? "Atualizar" : "Criar cupom"}</button>
      </form>
      <table className="mt-8 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.14em] text-muted-foreground"><tr><th className="py-2">Código</th><th>Tipo</th><th>Usos</th><th /></tr></thead>
        <tbody>
          {coupons.map((coupon) => (
            <tr key={coupon.id} className="border-t border-gold/15">
              <td className="py-3">{coupon.code}{!coupon.active ? " · inativo" : ""}</td>
              <td>{coupon.kind} {coupon.kind !== "frete_gratis" ? coupon.value : ""}</td>
              <td>{coupon.uses}{coupon.max_uses != null ? ` / ${coupon.max_uses}` : ""}</td>
              <td className="text-right"><button type="button" className="text-gold-deep" onClick={() => setForm({ ...coupon })}>Editar</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {message && <p className="mt-4 text-sm">{message}</p>}
    </AdminShell>
  );
}
