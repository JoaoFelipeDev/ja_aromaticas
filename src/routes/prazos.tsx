import { createFileRoute } from "@tanstack/react-router";
import { ContentPage, contentRouteOptions } from "@/components/shop/content-page";

export const Route = createFileRoute("/prazos")({
  ...contentRouteOptions("prazos"),
  component: function Prazos() {
    const page = Route.useLoaderData();
    return <ContentPage title={page.title} paragraphs={page.body} />;
  },
});
