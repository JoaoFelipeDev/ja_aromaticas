import { chromium } from "@playwright/test";

const base = "https://ja-aromaticas.vercel.app";
const browser = await chromium.launch();
const page = await browser.newPage();

page.on("response", async (response) => {
  if (response.request().method() !== "POST" || !response.url().includes("_serverFn")) return;
  try {
    const body = await response.text();
    if (body.includes("paymentUrl") || body.includes("Checkout") || body.includes("indispon")) {
      console.log("POST", body.replace(/\s+/g, " ").slice(0, 500));
    }
  } catch {
    // ignore
  }
});

await page.goto(`${base}/colecao/velas`, { waitUntil: "domcontentloaded" });
await page.evaluate(() => localStorage.setItem("js-aromas-cookies", "ok"));
await page.reload({ waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /^adicionar$/i }).first().click();
await page.getByRole("button", { name: /finalizar compra/i }).click();
await page.getByRole("textbox", { name: /nome completo/i }).fill("Comprador Playwright");
await page.getByRole("textbox", { name: /e-mail/i }).fill("playwright.mp@example.com");
await page.getByRole("textbox", { name: /^cpf$/i }).fill("529.982.247-25");
await page.getByRole("textbox", { name: /whatsapp/i }).fill("(11) 98888-7777");
await page.getByRole("textbox", { name: /^cep$/i }).fill("01310-100");
await page.waitForTimeout(2500);

const address = page.getByRole("textbox", { name: /^endereço$/i });
if (!(await address.inputValue())) {
  await address.fill("Avenida Paulista");
  await page.getByRole("textbox", { name: /^bairro$/i }).fill("Bela Vista");
  await page.getByRole("textbox", { name: /^cidade$/i }).fill("São Paulo");
}
await page.getByRole("textbox", { name: /^número$/i }).fill("100");
await page.getByRole("combobox", { name: /^uf$/i }).selectOption("SP");
await page.getByRole("button", { name: /ir para o pagamento/i }).click();

await Promise.race([
  page.waitForURL(/\/pedido\/|mercadopago|mercadolibre/, { timeout: 45000 }),
  page.waitForTimeout(45000),
]);
await page.waitForTimeout(3000);

console.log("URL", page.url());
const pay = page.getByRole("link", { name: /pagar com pix ou cartão/i });
const missing = page.getByText(/checkout de pagamento ainda não está configurado/i);
console.log("PAY_LINK", await pay.count());
console.log("MISSING", await missing.count());
if ((await pay.count()) > 0) console.log("HREF", await pay.getAttribute("href"));

await browser.close();
