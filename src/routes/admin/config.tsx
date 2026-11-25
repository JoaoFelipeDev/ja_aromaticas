import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell, Field, FileButton, MoneyInput, fieldClass } from "@/components/admin/ui";
import { loadAdminConfig, saveAdminConfig, testMelhorEnvio } from "@/lib/admin/api";
import { CAMPAIGN_LINKS, emptyCampaign, type CampaignSlide } from "@/lib/campaigns";
import { productImageUrl } from "@/lib/catalog";
import { getBrowserSupabase } from "@/lib/supabase/browser";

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
  const [meMode, setMeMode] = useState<"sandbox" | "prod">(initial.melhorEnvio.mode);
  const [meStatus, setMeStatus] = useState(initial.melhorEnvio);
  const [meSandboxToken, setMeSandboxToken] = useState("");
  const [meProdToken, setMeProdToken] = useState("");
  const [meTestResult, setMeTestResult] = useState<string | null>(null);
  const [meTesting, setMeTesting] = useState(false);
  const [hero, setHero] = useState(initial.hero);
  const [campaigns, setCampaigns] = useState<CampaignSlide[]>(initial.campaigns);
  const [rates, setRates] = useState(initial.rates);
  const [message, setMessage] = useState<string | null>(null);

  const patchCampaign = (id: string, partial: Partial<CampaignSlide>) => {
    setCampaigns((rows) => rows.map((row) => (row.id === id ? { ...row, ...partial } : row)));
  };

  const uploadCampaign = async (id: string, file: File) => {
    const path = `campaigns/${id}-${Date.now()}.jpg`;
    const { error } = await getBrowserSupabase()
      .storage.from("produtos")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) {
      setMessage(error.message);
      return;
    }
    patchCampaign(id, { image_path: path });
  };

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
              campaigns,
              rates,
              mercadoPago: {
                mode: mpMode,
                accessTokenTest: mpTestToken,
                accessTokenProd: mpProdToken,
              },
              melhorEnvio: {
                mode: meMode,
                accessTokenSandbox: meSandboxToken,
                accessTokenProd: meProdToken,
              },
            },
          })
            .then(() => {
              setMpStatus({
                mode: mpMode,
                testTokenSet: mpStatus.testTokenSet || Boolean(mpTestToken.trim()),
                prodTokenSet: mpStatus.prodTokenSet || Boolean(mpProdToken.trim()),
              });
              setMeStatus({
                mode: meMode,
                sandboxTokenSet: meStatus.sandboxTokenSet || Boolean(meSandboxToken.trim()),
                prodTokenSet: meStatus.prodTokenSet || Boolean(meProdToken.trim()),
              });
              setMpTestToken("");
              setMpProdToken("");
              setMeSandboxToken("");
              setMeProdToken("");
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
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl">Campanhas da home</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Foto larga na entrada da loja, no estilo de coleção (Natal, Dia das Crianças, Dia das
              Mães). Com data de início e fim, some sozinha. Sem data, fica até desligar. Sem
              campanha no ar, volta o hero de sempre.
            </p>
          </div>
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="grid gap-4 rounded-lg border border-gold/20 p-4 md:grid-cols-[10rem_1fr]"
            >
              <div className="space-y-2">
                {campaign.image_path ? (
                  <img
                    src={productImageUrl(campaign.image_path)}
                    alt=""
                    className="aspect-[4/3] w-full rounded-md object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center rounded-md border border-dashed border-gold/30 text-xs text-muted-foreground">
                    Sem foto
                  </div>
                )}
                <FileButton onFile={(file) => void uploadCampaign(campaign.id, file)}>
                  Enviar foto
                </FileButton>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Título">
                  <input
                    className={fieldClass}
                    placeholder="Coleção de Natal"
                    value={campaign.title}
                    onChange={(event) => patchCampaign(campaign.id, { title: event.target.value })}
                  />
                </Field>
                <Field label="Subtítulo">
                  <input
                    className={fieldClass}
                    placeholder="JS Aromas"
                    value={campaign.subtitle}
                    onChange={(event) =>
                      patchCampaign(campaign.id, { subtitle: event.target.value })
                    }
                  />
                </Field>
                <Field label="Abre em">
                  <select
                    className={fieldClass}
                    value={
                      CAMPAIGN_LINKS.some((item) => item.href === campaign.href)
                        ? campaign.href
                        : "/colecao/lancamentos"
                    }
                    onChange={(event) => patchCampaign(campaign.id, { href: event.target.value })}
                  >
                    {CAMPAIGN_LINKS.map((item) => (
                      <option key={item.href} value={item.href}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="No ar">
                  <select
                    className={fieldClass}
                    value={campaign.active ? "sim" : "nao"}
                    onChange={(event) =>
                      patchCampaign(campaign.id, { active: event.target.value === "sim" })
                    }
                  >
                    <option value="sim">Ligada</option>
                    <option value="nao">Desligada</option>
                  </select>
                </Field>
                <Field label="Começa em">
                  <input
                    className={fieldClass}
                    type="date"
                    value={campaign.starts_on ?? ""}
                    onChange={(event) =>
                      patchCampaign(campaign.id, { starts_on: event.target.value || null })
                    }
                  />
                </Field>
                <Field label="Termina em">
                  <input
                    className={fieldClass}
                    type="date"
                    value={campaign.ends_on ?? ""}
                    onChange={(event) =>
                      patchCampaign(campaign.id, { ends_on: event.target.value || null })
                    }
                  />
                </Field>
                <button
                  type="button"
                  className="text-left text-sm text-rose-700 md:col-span-2"
                  onClick={() =>
                    setCampaigns((rows) => rows.filter((row) => row.id !== campaign.id))
                  }
                >
                  Tirar campanha
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn-outline-gold px-4 py-2"
            onClick={() => setCampaigns((rows) => [...rows, emptyCampaign()])}
          >
            Nova campanha
          </button>
        </section>
        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <div>
            <h2 className="font-serif text-2xl">Pagamento da loja (Mercado Pago)</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Token para a cliente pagar na vitrine: Pix, crédito ou débito. Sem assinatura e sem
              cobrança recorrente. Não é o caderninho do Nubank e não é a Public Key. No Mercado
              Pago: Sua integração → Credenciais → Access Token. Teste começa com TEST-. Produção
              começa com APP_USR-.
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
        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <div>
            <h2 className="font-serif text-2xl">Frete (Melhor Envio)</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Uma conta, um token, várias transportadoras (Correios, Jadlog…). No Melhor Envio:
              Integrações → Permissões de Acesso → Gerar novo token. Cole aqui (produção). Sem token,
              o checkout usa a tabela por UF abaixo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded-full border px-3 py-1 text-sm ${meMode === "prod" ? "border-gold bg-gold/15" : "border-gold/30"}`}
              onClick={() => setMeMode("prod")}
            >
              Produção
            </button>
            <button
              type="button"
              className={`rounded-full border px-3 py-1 text-sm ${meMode === "sandbox" ? "border-gold bg-gold/15" : "border-gold/30"}`}
              onClick={() => setMeMode("sandbox")}
            >
              Sandbox
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Token de Permissões de Acesso → use <strong>Produção</strong>. Sandbox só serve com token
            gerado no ambiente sandbox do Melhor Envio.
            {meStatus.prodTokenSet
              ? " Token de produção já está salvo."
              : " Token de produção ainda não foi colocado."}
            {meStatus.sandboxTokenSet ? " Token de sandbox já está salvo." : ""}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Access Token produção">
              <input
                className={fieldClass}
                type="password"
                autoComplete="off"
                placeholder={
                  meStatus.prodTokenSet
                    ? "Deixe em branco para manter o atual"
                    : "Cole o token de Integrações → Permissões"
                }
                value={meProdToken}
                onChange={(event) => setMeProdToken(event.target.value)}
              />
            </Field>
            <Field label="Access Token sandbox (opcional)">
              <input
                className={fieldClass}
                type="password"
                autoComplete="off"
                placeholder={
                  meStatus.sandboxTokenSet
                    ? "Deixe em branco para manter o atual"
                    : "Só se tiver conta sandbox"
                }
                value={meSandboxToken}
                onChange={(event) => setMeSandboxToken(event.target.value)}
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-outline-gold text-sm"
              disabled={meTesting}
              onClick={() => {
                // Token de Permissões de Acesso é sempre produção — grava e testa nesse modo.
                setMeMode("prod");
                setMeTesting(true);
                setMeTestResult(null);
                void testMelhorEnvio({ data: { toCep: "01310100", mode: "prod" } })
                  .then((result) => {
                    setMeStatus((prev) => ({ ...prev, mode: result.mode }));
                    setMeMode(result.mode);
                    if (result.ok) {
                      const lines = result.quotes
                        .map((q) => `${q.name}: R$ ${q.cost.toFixed(2)} · ${q.daysMin} dias`)
                        .join(" · ");
                      setMeTestResult(
                        `Ok (${result.mode}): ${result.quotes.length} opções — ${lines || "sem detalhe"}`,
                      );
                      return;
                    }
                    setMeTestResult(
                      `Falhou (${result.mode}${result.status ? ` HTTP ${result.status}` : ""}): ${result.error}`,
                    );
                  })
                  .catch((error: unknown) => {
                    setMeTestResult(error instanceof Error ? error.message : "Erro ao testar.");
                  })
                  .finally(() => setMeTesting(false));
              }}
            >
              {meTesting ? "Testando…" : "Testar cotação (CEP SP)"}
            </button>
            {meTestResult && <p className="text-sm text-muted-foreground">{meTestResult}</p>}
          </div>
        </section>
        <section>
          <h2 className="mb-3 font-serif text-2xl">Frete por UF (fallback)</h2>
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
