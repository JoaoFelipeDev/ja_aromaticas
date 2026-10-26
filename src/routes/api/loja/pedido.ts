import { createFileRoute } from "@tanstack/react-router";
import { notifyOrderUpdated } from "@/lib/orders";

export const Route = createFileRoute("/api/loja/pedido")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = typeof process === "undefined" ? undefined : process.env["ORDERS_WEBHOOK_SECRET"];
        if (!expected || request.headers.get("x-loja-secret") !== expected) {
          return new Response("unauthorized", { status: 401 });
        }
        const payload = await request.json() as { record?: { id?: string; status?: string }; old_record?: { status?: string } };
        const id = payload.record?.id;
        if (id) await notifyOrderUpdated(id, payload.old_record?.status ?? null);
        return new Response("ok");
      },
    },
  },
});
