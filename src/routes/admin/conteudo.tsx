import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { AdminShell, Field, fieldClass } from "@/components/admin/ui";
import { Icon } from "@/components/shop/common";
import { deleteTestimonial, loadAdminContent, saveContent, saveTestimonial } from "@/lib/admin/api";
import type { SiteContent, Testimonial } from "@/lib/admin/types";

type ContentBlock = { title: string; text: string; icon: string };

const BLOCK_ICONS = [
  { name: "Hand", label: "Mão" },
  { name: "Leaf", label: "Folha" },
  { name: "Flame", label: "Chama" },
  { name: "Hourglass", label: "Ampulheta" },
  { name: "Flower2", label: "Flor" },
  { name: "Trees", label: "Árvores" },
  { name: "Citrus", label: "Cítrico" },
  { name: "Cookie", label: "Doce" },
  { name: "Wind", label: "Vento" },
  { name: "Sparkles", label: "Brilho" },
  { name: "Heart", label: "Coração" },
  { name: "Gift", label: "Presente" },
  { name: "Recycle", label: "Reciclagem" },
  { name: "Droplets", label: "Gotas" },
  { name: "Sun", label: "Sol" },
  { name: "Moon", label: "Lua" },
  { name: "Star", label: "Estrela" },
  { name: "Package", label: "Caixa" },
  { name: "Clock", label: "Relógio" },
  { name: "ShieldCheck", label: "Proteção" },
] as const;

function parseBlocks(body: SiteContent["body"]): ContentBlock[] {
  if (!Array.isArray(body)) return [];
  return body.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, string>;
    return [{ title: row.title ?? "", text: row.text ?? "", icon: row.icon || "Sparkles" }];
  });
}

function isBlockContent(content: SiteContent) {
  if (content.id === "benefits") return true;
  const first = Array.isArray(content.body) ? content.body[0] : null;
  return Boolean(first && typeof first === "object");
}

export const Route = createFileRoute("/admin/conteudo")({
  loader: () => loadAdminContent(),
  head: () => ({ meta: [{ title: "Conteúdo — Admin JS Aromas" }] }),
  component: Conteudo,
});

function Conteudo() {
  const initial = Route.useLoaderData();
  const [contents, setContents] = useState(initial.contents);
  const [testimonials, setTestimonials] = useState(initial.testimonials);
  const [selected, setSelected] = useState(contents[0]?.id ?? "sobre");
  const current = contents.find((row) => row.id === selected) ?? contents[0];
  const [message, setMessage] = useState<string | null>(null);

  return (
    <AdminShell title="Conteúdo do site">
      <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
        <aside className="space-y-1 text-sm">
          {contents.map((row) => (
            <button key={row.id} type="button" className={`block w-full rounded-md px-3 py-2 text-left ${row.id === selected ? "bg-gold/15" : ""}`} onClick={() => setSelected(row.id)}>
              {row.title || row.id}
            </button>
          ))}
        </aside>
        {current && <ContentEditor key={current.id} content={current} onSaved={async (next) => {
          await saveContent({ data: next });
          setContents((rows) => rows.map((row) => row.id === next.id ? next : row));
          setMessage("Página salva.");
        }} />}
      </div>
      <section className="mt-12">
        <h2 className="font-serif text-2xl">Depoimentos</h2>
        <TestimonialForm
          onSaved={async () => {
            const data = await loadAdminContent();
            setTestimonials(data.testimonials);
            setMessage("Depoimento salvo.");
          }}
        />
        <ul className="mt-6 space-y-3">
          {testimonials.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-4 rounded-md border border-gold/20 p-4 text-sm">
              <div>
                <p className="font-medium">{row.name} · {row.city}{row.active ? "" : " · oculto"}</p>
                <p className="mt-1 text-muted-foreground">{row.text}</p>
              </div>
              <button type="button" className="text-rose-700" onClick={() => void deleteTestimonial({ data: row.id }).then(async () => setTestimonials((await loadAdminContent()).testimonials))}>Excluir</button>
            </li>
          ))}
        </ul>
      </section>
      {message && <p className="mt-6 text-sm">{message}</p>}
    </AdminShell>
  );
}

function ContentEditor({ content, onSaved }: { content: SiteContent; onSaved: (next: SiteContent) => Promise<void> }) {
  const [title, setTitle] = useState(content.title);
  const [description, setDescription] = useState(content.description);
  const usesBlocks = isBlockContent(content);
  const [blocks, setBlocks] = useState(() => parseBlocks(content.body));
  const [text, setText] = useState(
    usesBlocks ? "" : Array.isArray(content.body) ? (content.body as string[]).join("\n\n") : "",
  );

  const updateBlock = (index: number, patch: Partial<ContentBlock>) => {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    setBlocks((current) => {
      const next = index + direction;
      if (next < 0 || next >= current.length) return current;
      const copy = [...current];
      const [item] = copy.splice(index, 1);
      if (!item) return current;
      copy.splice(next, 0, item);
      return copy;
    });
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const body = usesBlocks
          ? blocks.filter((block) => block.title.trim() || block.text.trim())
          : text.split(/\n\n+/).map((part) => part.trim()).filter(Boolean);
        void onSaved({ id: content.id, title, description, body });
      }}
    >
      <Field label="Título"><input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
      <Field label="Descrição"><input className={fieldClass} value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      {usesBlocks ? (
        <div className="space-y-3">
          <p className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">Blocos</p>
          <ul className="space-y-3">
            {blocks.map((block, index) => (
              <li key={index} className="rounded-md border border-gold/20 p-4">
                <div className="flex items-start gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-md border border-gold/30 bg-nude/40">
                    <Icon name={block.icon} className="h-7 w-7 text-gold-deep" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <Field label="Título">
                      <input className={fieldClass} value={block.title} onChange={(event) => updateBlock(index, { title: event.target.value })} />
                    </Field>
                    <Field label="Texto">
                      <textarea className={`${fieldClass} min-h-20`} value={block.text} onChange={(event) => updateBlock(index, { text: event.target.value })} />
                    </Field>
                    <div className="space-y-1.5">
                      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">Ícone</p>
                      <div className="flex flex-wrap gap-1.5">
                        {BLOCK_ICONS.map((icon) => {
                          const selected = block.icon === icon.name;
                          return (
                            <button
                              key={icon.name}
                              type="button"
                              title={icon.label}
                              aria-label={icon.label}
                              aria-pressed={selected}
                              className={`grid h-9 w-9 place-items-center rounded-md border ${selected ? "border-gold bg-gold/15 text-gold-deep" : "border-gold/20 text-muted-foreground hover:border-gold/50"}`}
                              onClick={() => updateBlock(index, { icon: icon.name })}
                            >
                              <Icon name={icon.name} className="h-4 w-4" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button type="button" className="grid h-8 w-8 place-items-center text-muted-foreground hover:text-cafe disabled:opacity-30" disabled={index === 0} onClick={() => moveBlock(index, -1)} aria-label="Subir bloco">
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button type="button" className="grid h-8 w-8 place-items-center text-muted-foreground hover:text-cafe disabled:opacity-30" disabled={index === blocks.length - 1} onClick={() => moveBlock(index, 1)} aria-label="Descer bloco">
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    <button type="button" className="mt-2 text-xs text-rose-700" onClick={() => setBlocks((current) => current.filter((_, i) => i !== index))}>
                      Remover
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn-outline-gold px-4 py-2"
            onClick={() => setBlocks((current) => [...current, { title: "", text: "", icon: "Sparkles" }])}
          >
            Adicionar bloco
          </button>
        </div>
      ) : (
        <Field label="Parágrafos">
          <textarea className={`${fieldClass} min-h-56`} value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
      )}
      <button className="btn-gold px-5 py-2">Salvar página</button>
    </form>
  );
}

function TestimonialForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [form, setForm] = useState<Omit<Testimonial, "id">>({ name: "", city: "", text: "", active: true, sort_order: 0 });
  return (
    <form
      className="mt-4 grid gap-3 md:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        void saveTestimonial({ data: form }).then(onSaved);
      }}
    >
      <Field label="Nome"><input className={fieldClass} required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Cidade"><input className={fieldClass} required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
      <div className="md:col-span-2">
        <Field label="Texto"><textarea className={`${fieldClass} min-h-24`} required value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} /></Field>
      </div>
      <button className="btn-gold px-4 py-2">Adicionar</button>
    </form>
  );
}
