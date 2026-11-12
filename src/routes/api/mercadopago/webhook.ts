import { createFileRoute } from "@tanstack/react-router";
import {
  fetchMercadoPagoPayment,
  mpWebhookSecret,
  verifyMercadoPagoSignature,
} from "@/lib/mercadopago";
import { applyMercadoPagoPayment } from "@/lib/orders";

async function handle(request: Request) {
  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id");
  const body =
    request.method === "POST"
      ? ((await request.json().catch(() => null)) as {
          data?: { id?: string };
          type?: string;
        } | null)
      : null;
  const paymentId = dataId ?? body?.data?.id;
  const valid = await verifyMercadoPagoSignature({
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId: paymentId ?? null,
  });
  const secret = await mpWebhookSecret();
  if (secret && !valid) return new Response("invalid signature", { status: 401 });
  if (!paymentId) return new Response("ok");
  const payment = await fetchMercadoPagoPayment(paymentId);
  if (payment) await applyMercadoPagoPayment(payment);
  return new Response("ok");
}

export const Route = createFileRoute("/api/mercadopago/webhook")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
