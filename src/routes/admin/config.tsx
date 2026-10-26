import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell, Field, fieldClass } from "@/components/admin/ui";
import { loadAdminConfig, saveAdminConfig } from "@/lib/admin/api";

export const Route = createFileRoute("/admin/config")({
  loader: () => loadAdminConfig(),
  head: () => ({ meta: [{ title: "Configurações — Admin JS Aromas" }] }),
  component: Config,
});

function Config() {
  const initial = Route.useLoaderData();
  const [company, setCompany] = useState(initial.company);
  const [announcement, setAnnouncement] = useState(initial.announcement);
  const [freeShippingFrom, setFreeShippingFrom] = useState(initial.freeShippingFrom);
  const [mpFeePercent, setMpFeePercent] = useState(initial.mpFeePercent);
  const [hero, setHero] = useState(initial.hero);
  const [rates, setRates] = useState(initial.rates);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <AdminShell title="Configurações">
      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          void saveAdminConfig({ data: { company, announcement, freeShippingFrom, mpFeePercent, hero, rates } })
            .then(() => setMessage("Configurações salvas."))
            .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Não salvou."));
        }}
      >
        <section className="grid gap-4 md:grid-cols-2">
          <Field label="Nome legal"><input className={fieldClass} value={company.legalName} onChange={(event) => setCompany({ ...company, legalName: event.target.value })} /></Field>
          <Field label="E-mail"><input className={fieldClass} value={company.email} onChange={(event) => setCompany({ ...company, email: event.target.value })} /></Field>
          <Field label="WhatsApp"><input className={fieldClass} value={company.whatsapp} onChange={(event) => setCompany({ ...company, whatsapp: event.target.value })} /></Field>
          <Field label="WhatsApp (exibição)"><input className={fieldClass} value={company.whatsappDisplay} onChange={(event) => setCompany({ ...company, whatsappDisplay: event.target.value })} /></Field>
          <Field label="Instagram"><input className={fieldClass} value={company.instagram} onChange={(event) => setCompany({ ...company, instagram: event.target.value })} /></Field>
          <Field label="Handle"><input className={fieldClass} value={company.instagramHandle} onChange={(event) => setCompany({ ...company, instagramHandle: event.target.value })} /></Field>
          <Field label="CNPJ"><input className={fieldClass} value={company.cnpj} onChange={(event) => setCompany({ ...company, cnpj: event.target.value })} /></Field>
          <Field label="Endereço"><input className={fieldClass} value={company.address} onChange={(event) => setCompany({ ...company, address: event.target.value })} /></Field>
          <Field label="CEP de origem"><input className={fieldClass} value={company.originCep ?? ""} onChange={(event) => setCompany({ ...company, originCep: event.target.value })} /></Field>
          <Field label="Cidade de origem"><input className={fieldClass} value={company.originCity ?? ""} onChange={(event) => setCompany({ ...company, originCity: event.target.value })} /></Field>
        </section>
        <section className="grid gap-4 md:grid-cols-2">
          <Field label="Barra de anúncio"><input className={fieldClass} value={announcement} onChange={(event) => setAnnouncement(event.target.value)} /></Field>
          <Field label="Título do hero"><input className={fieldClass} value={hero.title} onChange={(event) => setHero({ ...hero, title: event.target.value })} /></Field>
          <Field label="Subtítulo do hero"><input className={fieldClass} value={hero.subtitle} onChange={(event) => setHero({ ...hero, subtitle: event.target.value })} /></Field>
          <Field label="Frete grátis a partir de"><input className={fieldClass} type="number" value={freeShippingFrom} onChange={(event) => setFreeShippingFrom(Number(event.target.value))} /></Field>
          <Field label="Taxa Mercado Pago (%)"><input className={fieldClass} type="number" step="0.1" value={mpFeePercent} onChange={(event) => setMpFeePercent(Number(event.target.value))} /></Field>
        </section>
        <section>
          <h2 className="mb-3 font-serif text-2xl">Frete por UF</h2>
          <div className="grid gap-2">
            {rates.map((rate, index) => (
              <div key={rate.state} className="grid grid-cols-4 gap-2 text-sm">
                <p className="self-center">{rate.state}</p>
                <input className={fieldClass} type="number" value={rate.cost} onChange={(event) => {
                  const next = [...rates];
                  next[index] = { ...rate, cost: Number(event.target.value) };
                  setRates(next);
                }} />
                <input className={fieldClass} type="number" value={rate.days_min} onChange={(event) => {
                  const next = [...rates];
                  next[index] = { ...rate, days_min: Number(event.target.value) };
                  setRates(next);
                }} />
                <input className={fieldClass} type="number" value={rate.days_max} onChange={(event) => {
                  const next = [...rates];
                  next[index] = { ...rate, days_max: Number(event.target.value) };
                  setRates(next);
                }} />
              </div>
            ))}
          </div>
        </section>
        <button className="btn-gold px-6 py-3">Salvar configurações</button>
        {message && <p className="text-sm">{message}</p>}
      </form>
    </AdminShell>
  );
}
