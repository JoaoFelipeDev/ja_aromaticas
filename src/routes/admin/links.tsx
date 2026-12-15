import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { AdminShell, Field, fieldClass } from "@/components/admin/ui";
import { loadAdminLinksPage, saveAdminLinksPage } from "@/lib/admin/api";
import { whatsAppMeUrl } from "@/lib/brazil";
import {
  LINKS_DESTINATION_OPTIONS,
  LINKS_INSTAGRAM,
  LINKS_WHATSAPP,
  isValidLinksHref,
  type LinksPageConfig,
  type LinksPageItem,
  type LinksPageSeal,
  validateLinksPage,
} from "@/lib/links-page";

export const Route = createFileRoute("/admin/links")({
  loader: () => loadAdminLinksPage(),
  head: () => ({ meta: [{ title: "Página de Links — Admin JS Aromas" }] }),
  component: AdminLinksPage,
});

function moveItem<T>(list: T[], index: number, direction: -1 | 1) {
  const next = index + direction;
  if (next < 0 || next >= list.length) return list;
  const copy = [...list];
  const [row] = copy.splice(index, 1);
  if (!row) return list;
  copy.splice(next, 0, row);
  return copy;
}

function destinationSelectValue(href: string) {
  return LINKS_DESTINATION_OPTIONS.some((option) => option.value === href)
    ? href
    : "custom";
}

function isSocialItem(item: LinksPageItem) {
  return item.icon === "whatsapp" || item.icon === "instagram" || item.id === "whatsapp" || item.id === "instagram";
}

/** Expande sentinelas para URLs editáveis no formulário. */
function expandSocialHrefs(
  config: LinksPageConfig,
  company: { whatsapp: string; instagram: string },
): LinksPageConfig {
  return {
    ...config,
    items: config.items.map((item) => {
      if (item.href === LINKS_WHATSAPP) {
        return {
          ...item,
          href: whatsAppMeUrl(company.whatsapp) ?? "https://wa.me/",
        };
      }
      if (item.href === LINKS_INSTAGRAM) {
        return {
          ...item,
          href: company.instagram?.trim() || "https://instagram.com/",
        };
      }
      return item;
    }),
  };
}

function AdminLinksPage() {
  const initial = Route.useLoaderData();
  const [form, setForm] = useState<LinksPageConfig>(() =>
    expandSocialHrefs(initial.linksPage, initial.company),
  );
  const [customHrefs, setCustomHrefs] = useState<Record<string, string>>(() => {
    const expanded = expandSocialHrefs(initial.linksPage, initial.company);
    const map: Record<string, string> = {};
    for (const item of expanded.items) {
      if (!LINKS_DESTINATION_OPTIONS.some((option) => option.value === item.href)) {
        map[item.id] = item.href;
      }
    }
    return map;
  });
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const patchSeal = (index: number, patch: Partial<LinksPageSeal>) => {
    setForm((current) => ({
      ...current,
      seals: current.seals.map((seal, i) => (i === index ? { ...seal, ...patch } : seal)),
    }));
  };

  const patchItem = (index: number, patch: Partial<LinksPageItem>) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const applyCompanySocial = (index: number, kind: "whatsapp" | "instagram") => {
    const href =
      kind === "whatsapp"
        ? whatsAppMeUrl(initial.company.whatsapp) ?? "https://wa.me/"
        : initial.company.instagram?.trim() || "https://instagram.com/";
    setCustomHrefs((current) => ({ ...current, [form.items[index]?.id ?? kind]: href }));
    patchItem(index, { href });
  };

  return (
    <AdminShell title="Página de Links">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Textos e destinos de{" "}
        <Link to="/links" className="text-gold-deep underline-offset-2 hover:underline">
          /links
        </Link>
        . Nos botões de WhatsApp e Instagram você cola o link completo (wa.me ou perfil). O número
        padrão da loja continua em{" "}
        <Link to="/admin/config" className="text-gold-deep underline-offset-2 hover:underline">
          Configurações
        </Link>
        .
      </p>

      <form
        className="mt-8 space-y-10"
        onSubmit={(event) => {
          event.preventDefault();
          const checked = validateLinksPage(form);
          if (!checked.ok) {
            setErrors(checked.errors);
            setMessage(null);
            return;
          }
          setSaving(true);
          setErrors([]);
          void saveAdminLinksPage({ data: checked.value })
            .then((saved) => {
              setForm(expandSocialHrefs(saved, initial.company));
              setMessage("Página de links salva.");
            })
            .catch((err: unknown) => {
              setMessage(err instanceof Error ? err.message : "Não salvou.");
            })
            .finally(() => setSaving(false));
        }}
      >
        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <h2 className="font-serif text-2xl">Topo</h2>
          <Field label="Slogan">
            <textarea
              className={`${fieldClass} min-h-20`}
              value={form.slogan}
              maxLength={160}
              onChange={(event) => setForm({ ...form, slogan: event.target.value })}
            />
          </Field>
        </section>

        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <h2 className="font-serif text-2xl">Selos</h2>
          <ul className="space-y-3">
            {form.seals.map((seal, index) => (
              <li key={seal.id} className="rounded-md border border-gold/20 p-4">
                <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                  <Field label="Texto">
                    <textarea
                      className={`${fieldClass} min-h-16`}
                      value={seal.text}
                      maxLength={80}
                      onChange={(event) => patchSeal(index, { text: event.target.value })}
                    />
                  </Field>
                  <Field label="Visível">
                    <select
                      className={fieldClass}
                      value={seal.visible ? "sim" : "nao"}
                      onChange={(event) =>
                        patchSeal(index, { visible: event.target.value === "sim" })
                      }
                    >
                      <option value="sim">Mostrar</option>
                      <option value="nao">Ocultar</option>
                    </select>
                  </Field>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-lg border border-gold/20 p-5">
          <h2 className="font-serif text-2xl">Links</h2>
          <p className="text-sm text-muted-foreground">
            O card alto é a loja; os demais são botões. WhatsApp e Instagram: edite o link de destino
            abaixo de cada um.
          </p>
          <ul className="space-y-3">
            {form.items.map((item, index) => {
              const social = isSocialItem(item);
              const selectValue = destinationSelectValue(item.href);
              return (
                <li key={item.id} className="rounded-md border border-gold/20 p-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="grid gap-3 md:grid-cols-2">
                        <Field label="Texto">
                          <input
                            className={fieldClass}
                            value={item.label}
                            maxLength={60}
                            onChange={(event) =>
                              patchItem(index, { label: event.target.value })
                            }
                          />
                        </Field>
                        <Field label="Visível">
                          <select
                            className={fieldClass}
                            value={item.visible ? "sim" : "nao"}
                            onChange={(event) =>
                              patchItem(index, { visible: event.target.value === "sim" })
                            }
                          >
                            <option value="sim">Mostrar</option>
                            <option value="nao">Ocultar</option>
                          </select>
                        </Field>

                        {social ? (
                          <div className="space-y-2 md:col-span-2">
                            <Field
                              label={
                                item.icon === "whatsapp" || item.id === "whatsapp"
                                  ? "Link do WhatsApp"
                                  : "Link do Instagram"
                              }
                            >
                              <input
                                className={fieldClass}
                                type="url"
                                placeholder={
                                  item.icon === "whatsapp" || item.id === "whatsapp"
                                    ? "https://wa.me/55…"
                                    : "https://instagram.com/…"
                                }
                                value={item.href}
                                onChange={(event) => {
                                  const href = event.target.value;
                                  setCustomHrefs((current) => ({
                                    ...current,
                                    [item.id]: href,
                                  }));
                                  patchItem(index, { href });
                                }}
                              />
                            </Field>
                            {item.href && !isValidLinksHref(item.href) && (
                              <p className="text-xs text-rose-700">
                                Use um link http(s):// completo (ex.: https://wa.me/55… ou
                                https://instagram.com/…).
                              </p>
                            )}
                            <button
                              type="button"
                              className="text-left text-xs text-gold-deep underline-offset-2 hover:underline"
                              onClick={() =>
                                applyCompanySocial(
                                  index,
                                  item.icon === "instagram" || item.id === "instagram"
                                    ? "instagram"
                                    : "whatsapp",
                                )
                              }
                            >
                              Usar o{" "}
                              {item.icon === "instagram" || item.id === "instagram"
                                ? "Instagram"
                                : "WhatsApp"}{" "}
                              das Configurações
                              {item.icon === "whatsapp" || item.id === "whatsapp"
                                ? ` (${initial.company.whatsappDisplay})`
                                : initial.company.instagram
                                  ? ` (${initial.company.instagram})`
                                  : ""}
                            </button>
                          </div>
                        ) : (
                          <>
                            <Field label="Destino">
                              <select
                                className={fieldClass}
                                value={selectValue}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  if (value === "custom") {
                                    const custom = customHrefs[item.id] || "https://";
                                    patchItem(index, { href: custom });
                                    return;
                                  }
                                  patchItem(index, { href: value });
                                }}
                              >
                                {LINKS_DESTINATION_OPTIONS.filter(
                                  (option) =>
                                    option.value !== LINKS_WHATSAPP &&
                                    option.value !== LINKS_INSTAGRAM,
                                ).map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                                <option value="custom">URL personalizada…</option>
                              </select>
                            </Field>
                            {selectValue === "custom" && (
                              <Field label="URL ou rota">
                                <input
                                  className={fieldClass}
                                  placeholder="https://… ou /rota"
                                  value={item.href}
                                  onChange={(event) => {
                                    const href = event.target.value;
                                    setCustomHrefs((current) => ({
                                      ...current,
                                      [item.id]: href,
                                    }));
                                    patchItem(index, { href });
                                  }}
                                />
                                {item.href && !isValidLinksHref(item.href) && (
                                  <p className="mt-1 text-xs text-rose-700">
                                    Use /rota interna ou http(s)://…
                                  </p>
                                )}
                              </Field>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center text-muted-foreground hover:text-cafe disabled:opacity-30"
                        disabled={index === 0}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            items: moveItem(current.items, index, -1),
                          }))
                        }
                        aria-label="Subir link"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center text-muted-foreground hover:text-cafe disabled:opacity-30"
                        disabled={index === form.items.length - 1}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            items: moveItem(current.items, index, 1),
                          }))
                        }
                        aria-label="Descer link"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {errors.length > 0 && (
          <ul className="space-y-1 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
        {message && <p className="text-sm">{message}</p>}

        <button type="submit" className="btn-gold px-6 py-3" disabled={saving}>
          {saving ? "Salvando…" : "Salvar página de links"}
        </button>
      </form>
    </AdminShell>
  );
}
