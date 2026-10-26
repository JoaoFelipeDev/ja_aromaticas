import { createFileRoute } from "@tanstack/react-router";
import { ContentPage, contentRouteOptions } from "@/components/shop/content-page";

export const Route = createFileRoute("/termos")({
  ...contentRouteOptions("termos"),
  component: function Termos() {
    const page = Route.useLoaderData();
    return <ContentPage title={page.title} paragraphs={page.body} />;
  },
});
