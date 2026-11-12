import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell, Field, MoneyInput, fieldClass } from "@/components/admin/ui";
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
  const [mpMode, setMpMode] = useState<"test" | "prod">(initial.mercadoPago.mode);
  const [mpStatus, setMpStatus] = useState(initial.mercadoPago);
  const [mpTestToken, setMpTestToken] = useState("");
  const [mpProdToken, setMpProdToken] = useState("");
  const [mpWebhook, setMpWebhook] = useState("");
  const [hero, setHero] = useState(initial.hero);
  const [rates, setRates] = useState(initial.rates);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <AdminShell title="Configurações">
      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          void saveAdminConfig({
            data: {
              company,
              announcement,
              freeShippingFrom,
              mpFeePercent,
              hero,
              rates,
              mercadoPago: {
                mode: mpMode,
                accessTokenTest: mpTestToken,
                accessTokenProd: mpProdToken,
                webhookSecret: mpWebhook,
              },
            },
          })
            .then(() => {
              setMpStatus({
                mode: mpMode,
                testTokenSet: mpStatus.testTokenSet || Boolean(mpTestToken.trim()),
                prodTokenSet: mpStatus.prodTokenSet || Boolean(mpProdToken.trim()),
                webhookSet: mpStatus.webhookSet || Boolean(mpWebhook.trim()),
              });
              setMpTestToken("");
              setMpProdToken("");
              setMpWebhook("");
              setMessage("Configurações salvas.");
            })
            .catch((err: unknown) =>
              setMessage(err instanceof Error ? err.message : "Não salvou."),
            );
        }}
      >
        <section className="grid gap-4 md:grid-cols-2">
          <Field label="Nome legal">
            <input
              className={fieldClass}
              value={company.legalName}
              onChange={(event) => setCompany({ ...company, legalName: event.target.value })}
            />
          </Field>
          <Field label="E-mail">
            <input
              className={fieldClass}
              value={company.email}
              onChange={(event) => setCompany({ ...company, email: event.target.value })}
            />
          </Field>
          <Field label="WhatsApp">
            <input
              className={fieldClass}
              value={company.whatsapp}
              onChange={(event) => setCompany({ ...company, whatsapp: event.target.value })}
            />
          </Field>
          <Field label="WhatsApp (exibição)">
            <input
              className={fieldClass}
              value={company.whatsappDisplay}
              onChange={(event) => setCompany({ ...company, whatsappDisplay: event.target.value })}
            />
          </Field>
          <Field label="Instagram">
            <input
              className={fieldClass}
              value={company.instagram}
              onChange={(event) => setCompany({ ...company, instagram: event.target.value })}
            />
          </Field>
          <Field label="Handle">
            <input
              className={fieldClass}
              value={company.instagramHandle}
              onChange={(event) => setCompany({ ...company, instagramHandle: event.target.value })}
            />
          </Field>
          <Field label="CNPJ">
            <input
              className={fieldClass}
              value={company.cnpj}
              onChange={(event) => setCompany({ ...company, cnpj: event.target.value })}
            />
          </Field>
          <Field label="Endereço">
            <input
              className={fieldClass}
              value={company.address}
              onChange={(event) => setCompany({ ...company, address: event.target.value })}
            />
          </Field>
          <Field label="CEP de origem">
            <input
              className={fieldClass}
              value={company.originCep ?? ""}
              onChange={(event) => setCompany({ ...company, originCep: event.target.value })}
            />
          </Field>
          <Field label="Cidade de origem">
            <input
              className={fieldClass}
              value={company.originCity ?? ""}
              onChange={(event) => setCompany({ ...company, originCity: event.target.value })}
            />
          </Field>
        </section>
        <section className="grid gap-4 md:grid-cols-2">
          <Field label="Barra de anúncio">
            <input
              className={fieldClass}
              value={announcement}
              onChange={(event) => setAnnouncement(event.target.value)}
            />
          </Field>
          <Field label="Título do hero">
            <input
              className={fieldClass}
              value={hero.title}
              onChange={(event) => setHero({ ...hero, title: event.target.value })}
            />
          </Field>
          <Field label="Subtítulo do hero">
            <input
              className={fieldClass}
              value={hero.subtitle}
              onChange={(event) => setHero({ ...hero, subtitle: event.target.value })}
            />
          </Field>
          <Field label="Frete grátis a partir de">
            <MoneyInput
              value={freeShippingFrom}
              onChange={(next) => setFreeShippingFrom(next ?? 0)}
            />
          </Field>
        </section>
        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <div>
            <h2 className="font-serif text-2xl">Pagamento da loja (Mercado Pago)</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Aqui entra o token que faz a cliente pagar na vitrine (Pix ou cartão). Não é o
              caderninho do Nubank e não é a Public Key. No Mercado Pago: Sua integração →
              Credenciais → Access Token. Teste começa com TEST-. Produção começa com APP_USR-.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded-full border px-3 py-1 text-sm ${mpMode === "test" ? "border-gold bg-gold/15" : "border-gold/30"}`}
              onClick={() => setMpMode("test")}
            >
              Teste
            </button>
            <button
              type="button"
              className={`rounded-full border px-3 py-1 text-sm ${mpMode === "prod" ? "border-gold bg-gold/15" : "border-gold/30"}`}
              onClick={() => setMpMode("prod")}
            >
              Produção
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Agora o checkout usa o token de {mpMode === "test" ? "teste" : "produção"}.
            {mpStatus.testTokenSet
              ? " Token de teste já está salvo."
              : " Token de teste ainda não foi colocado."}
            {mpStatus.prodTokenSet
              ? " Token de produção já está salvo."
              : " Token de produção ainda não foi colocado."}
            {mpStatus.webhookSet
              ? " Segredo do webhook já está salvo."
              : " Segredo do webhook ainda não foi colocado."}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Access Token de teste (TEST-…)">
              <input
                className={fieldClass}
                type="password"
                autoComplete="off"
                placeholder={
                  mpStatus.testTokenSet
                    ? "Deixe em branco para manter o atual"
                    : "Cole o token de teste"
                }
                value={mpTestToken}
                onChange={(event) => setMpTestToken(event.target.value)}
              />
            </Field>
            <Field label="Access Token de produção (APP_USR-…)">
              <input
                className={fieldClass}
                type="password"
                autoComplete="off"
                placeholder={
                  mpStatus.prodTokenSet
                    ? "Deixe em branco para manter o atual"
                    : "Cole o token de produção"
                }
                value={mpProdToken}
                onChange={(event) => setMpProdToken(event.target.value)}
              />
            </Field>
            <Field label="Segredo do webhook (assinatura)">
              <input
                className={fieldClass}
                type="password"
                autoComplete="off"
                placeholder={
                  mpStatus.webhookSet
                    ? "Deixe em branco para manter o atual"
                    : "Cole o secret do webhook"
                }
                value={mpWebhook}
                onChange={(event) => setMpWebhook(event.target.value)}
              />
            </Field>
            <Field label="Estimativa de taxa no dashboard (%)">
              <input
                className={fieldClass}
                type="number"
                step="0.1"
                value={mpFeePercent}
                onChange={(event) => setMpFeePercent(Number(event.target.value))}
              />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            A porcentagem não cobra a cliente. Só ajuda o dashboard a estimar o lucro. A taxa real o
            Mercado Pago desconta na conta deles.
          </p>
        </section>
        <section>
          <h2 className="mb-3 font-serif text-2xl">Frete por UF</h2>
          <div className="grid gap-2">
            {rates.map((rate, index) => (
              <div key={rate.state} className="grid grid-cols-4 gap-2 text-sm">
                <p className="self-center">{rate.state}</p>
                <MoneyInput
                  value={rate.cost}
                  onChange={(value) => {
                    const next = [...rates];
                    next[index] = { ...rate, cost: value ?? 0 };
                    setRates(next);
                  }}
                />
                <input
                  className={fieldClass}
                  type="number"
                  value={rate.days_min}
                  onChange={(event) => {
                    const next = [...rates];
                    next[index] = { ...rate, days_min: Number(event.target.value) };
                    setRates(next);
                  }}
                />
                <input
                  className={fieldClass}
                  type="number"
                  value={rate.days_max}
                  onChange={(event) => {
                    const next = [...rates];
                    next[index] = { ...rate, days_max: Number(event.target.value) };
                    setRates(next);
                  }}
                />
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
