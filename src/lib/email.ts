import { company, orderStatusLabel, siteUrl } from "@/lib/site";
import { formatBRL } from "@/data/mock";

type OrderMail = {
  id: string;
  customer_name: string;
  email?: string | null | undefined;
  status: string;
  subtotal: number;
  shipping_cost: number;
  total: number;
  tracking_code?: string | null;
  access_token?: string | null;
  items?: { name: string; qty: number; unit_price: number }[];
};

function resendKey() {
  return typeof process === "undefined" ? undefined : process.env["RESEND_API_KEY"];
}

function fromAddress() {
  return (typeof process === "undefined" ? undefined : process.env["RESEND_FROM"]) ?? `JS Aromas <${company.email}>`;
}

function storeInbox() {
  return (typeof process === "undefined" ? undefined : process.env["LOJA_EMAIL"]) ?? company.email;
}

async function sendEmail(to: string, subject: string, html: string) {
  const key = resendKey();
  if (!key) {
    console.info(`[email skipped] ${subject} → ${to}`);
    return false;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: fromAddress(), to: [to], subject, html }),
  });
  if (!response.ok) {
    console.error("Resend error", await response.text());
    return false;
  }
  return true;
}

function wrap(title: string, body: string) {
  return `<div style="font-family:Georgia,serif;color:#3B2F2A;background:#FAF7F2;padding:32px">
    <h1 style="font-weight:400">${title}</h1>
    ${body}
    <p style="margin-top:32px;font-size:13px;color:#7a6a62">JS Aromas · ${company.email}</p>
  </div>`;
}

function itemsHtml(order: OrderMail) {
  const rows = (order.items ?? [])
    .map((item) => `<li>${item.qty}× ${item.name} — ${formatBRL(item.unit_price * item.qty)}</li>`)
    .join("");
  return `<ul>${rows}</ul>
    <p>Frete: ${order.shipping_cost === 0 ? "grátis" : formatBRL(order.shipping_cost)}</p>
    <p><strong>Total ${formatBRL(order.total || order.subtotal + order.shipping_cost)}</strong></p>
    <p><a href="${siteUrl()}/pedido/${order.id}${order.access_token ? `?token=${order.access_token}` : ""}">Ver pedido</a></p>`;
}

export async function sendOrderReceived(order: OrderMail) {
  if (!order.email) return;
  await sendEmail(
    order.email,
    "Pedido recebido — JS Aromas",
    wrap("Pedido recebido", `<p>Olá, ${order.customer_name}. Guardamos o seu pedido. Conclua o pagamento para seguirmos com o envio.</p>${itemsHtml(order)}`),
  );
}

export async function sendPaymentConfirmed(order: OrderMail) {
  if (order.email) {
    await sendEmail(
      order.email,
      "Pagamento confirmado — JS Aromas",
      wrap("Pagamento confirmado", `<p>Recebemos o seu pagamento. O pedido entra em separação.</p>${itemsHtml(order)}`),
    );
  }
  await sendEmail(
    storeInbox(),
    `Novo pedido pago ${order.id}`,
    wrap("Pedido pago", `<p>${order.customer_name} · ${order.email ?? ""}</p>${itemsHtml(order)}`),
  );
}

export async function sendQuoteSent(quote: {
  company_name: string;
  contact_name: string;
  email: string;
  valid_until: string | null;
  shipping_cost: number;
  discount: number;
  total: number;
  note: string | null;
  quote_items: { name: string; qty: number; unit_price: number }[];
}) {
  if (!quote.email) return false;
  const who = quote.contact_name || quote.company_name;
  const rows = quote.quote_items
    .map((item) => `<li>${item.qty}× ${item.name} — ${formatBRL(item.unit_price * item.qty)}</li>`)
    .join("");
  const sent = await sendEmail(
    quote.email,
    `Orçamento JS Aromas — ${quote.company_name}`,
    wrap(
      "Orçamento JS Aromas",
      `<p>Olá, ${who}. Segue o orçamento para ${quote.company_name}.</p>
       <ul>${rows}</ul>
       <p>Frete: ${quote.shipping_cost === 0 ? "a combinar / grátis" : formatBRL(quote.shipping_cost)}</p>
       ${quote.discount ? `<p>Desconto: ${formatBRL(quote.discount)}</p>` : ""}
       <p><strong>Total ${formatBRL(quote.total)}</strong></p>
       ${quote.valid_until ? `<p>Válido até ${new Date(`${quote.valid_until}T12:00:00`).toLocaleDateString("pt-BR")}.</p>` : ""}
       ${quote.note ? `<p>${quote.note}</p>` : ""}
       <p>Responda este e-mail ou fale no WhatsApp para aceitar.</p>`,
    ),
  );
  await sendEmail(
    storeInbox(),
    `Orçamento enviado — ${quote.company_name}`,
    wrap("Orçamento enviado", `<p>${quote.company_name} · ${quote.email}</p><ul>${rows}</ul><p><strong>Total ${formatBRL(quote.total)}</strong></p>`),
  );
  return sent;
}

export async function sendOrderShipped(order: OrderMail) {
  if (!order.email) return;
  await sendEmail(
    order.email,
    "Seu pedido foi enviado — JS Aromas",
    wrap(
      "Pedido enviado",
      `<p>Seu pedido saiu para entrega. Status: ${orderStatusLabel[order.status] ?? order.status}.</p>
       ${order.tracking_code ? `<p>Rastreio: <strong>${order.tracking_code}</strong></p>` : ""}
       ${itemsHtml(order)}`,
    ),
  );
}
