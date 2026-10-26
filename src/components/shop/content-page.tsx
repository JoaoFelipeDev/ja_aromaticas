import { ShopFrame } from "./frame";
import type { ContentPageId } from "@/lib/cms";
import { fetchContentPage } from "@/lib/cms";
import { pages } from "@/lib/content-pages";

export function ContentPage({ title, paragraphs }: { title: string; paragraphs: readonly string[] }) {
  return (
    <ShopFrame title={title}>
      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        {paragraphs.map((p) => <p key={p}>{p}</p>)}
      </div>
    </ShopFrame>
  );
}

export function contentRouteOptions(id: ContentPageId) {
  const fallback = pages[id];
  return {
    loader: () => fetchContentPage({ data: id }),
    head: () => ({ meta: [{ title: `${fallback.title} — JS Aromas` }, { name: "description", content: fallback.description }] }),
  };
}
