import { createFileRoute } from "@tanstack/react-router";
import { ContentPage, contentRouteOptions } from "@/components/shop/content-page";

export const Route = createFileRoute("/sustentabilidade")({
  ...contentRouteOptions("sustentabilidade"),
  component: function Sustentabilidade() {
    const page = Route.useLoaderData();
    return <ContentPage title={page.title} paragraphs={page.body} />;
  },
});
