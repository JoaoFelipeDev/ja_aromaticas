import { expect, type Page } from "@playwright/test";

/** CPF válido só para teste (mesmo dos testes unitários do projeto). */
export const TEST_BUYER = {
  name: "Comprador Playwright",
  email: `playwright.e2e.${Date.now()}@example.com`,
  cpf: "529.982.247-25",
  phone: "(11) 98888-7777",
  zip: "01310-100",
  number: "100",
  complement: "Sala E2E",
} as const;

async function prepareShop(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.setItem("js-aromas-cookies", "ok"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: /^adicionar/i }).first()).toBeEnabled({
    timeout: 45_000,
  });
}

export async function addFirstAvailableProduct(page: Page) {
  await prepareShop(page, "/colecao/velas");
  await page.getByRole("button", { name: /^adicionar$/i }).first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible({ timeout: 20_000 });
  await expect(sheet.getByRole("button", { name: /finalizar compra/i })).toBeEnabled();
}

export async function goToCheckout(page: Page) {
  const finish = page.getByRole("button", { name: /finalizar compra/i });
  if (await finish.isVisible().catch(() => false)) {
    await finish.click();
  } else {
    await page.getByRole("button", { name: /sacola/i }).click();
    await page.getByRole("button", { name: /finalizar compra/i }).click();
  }
  await expect(page.getByRole("heading", { name: /compra rápida/i })).toBeVisible();
}

export async function fillCheckoutAndSubmit(page: Page, email = TEST_BUYER.email) {
  await page.getByRole("textbox", { name: /nome completo/i }).fill(TEST_BUYER.name);
  const emailField = page.getByRole("textbox", { name: /e-mail/i });
  if (await emailField.isEditable()) await emailField.fill(email);
  await page.getByRole("textbox", { name: /^cpf$/i }).fill(TEST_BUYER.cpf);
  await page.getByRole("textbox", { name: /whatsapp/i }).fill(TEST_BUYER.phone);
  await page.getByRole("textbox", { name: /^cep$/i }).fill(TEST_BUYER.zip);

  // ViaCEP preenche o resto; se demorar, completa na mão.
  const address = page.getByRole("textbox", { name: /^endereço$/i });
  try {
    await expect.poll(async () => address.inputValue(), { timeout: 10_000 }).not.toBe("");
  } catch {
    await address.fill("Avenida Paulista");
    await page.getByRole("textbox", { name: /^bairro$/i }).fill("Bela Vista");
    await page.getByRole("textbox", { name: /^cidade$/i }).fill("São Paulo");
  }
  if (!(await page.getByRole("textbox", { name: /^bairro$/i }).inputValue())) {
    await page.getByRole("textbox", { name: /^bairro$/i }).fill("Bela Vista");
  }
  if (!(await page.getByRole("textbox", { name: /^cidade$/i }).inputValue())) {
    await page.getByRole("textbox", { name: /^cidade$/i }).fill("São Paulo");
  }

  await page.getByRole("textbox", { name: /^número$/i }).fill(TEST_BUYER.number);
  await page.getByRole("textbox", { name: /complemento/i }).fill(TEST_BUYER.complement);
  await page.getByRole("combobox", { name: /^uf$/i }).selectOption("SP");

  await expect(page.getByRole("group", { name: /transportadora/i })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: /ir para o pagamento/i }).click();

  const formError = page.locator("p.text-destructive, .text-destructive");
  if (await formError.isVisible({ timeout: 3_000 }).catch(() => false)) {
    throw new Error(`Checkout falhou: ${await formError.innerText()}`);
  }
}

export async function waitForOrderPage(page: Page) {
  // Pode ir a /pedido/:id e em seguida auto-redirecionar ao Checkout Pro.
  await page.waitForURL(/\/pedido\/[^/]+|mercadopago\.com|mercadolibre\.com/, {
    timeout: 90_000,
  });
  if (/mercadopago|mercadolibre/i.test(page.url())) return "mp-redirect";

  const match = page.url().match(/\/pedido\/([^/?]+)/);
  const orderId = match?.[1] ?? "";
  expect(orderId.length).toBeGreaterThan(0);

  const wentToMp = await page
    .waitForURL(/mercadopago\.com|mercadolibre\.com/, { timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  if (wentToMp) return "mp-redirect";
  return orderId;
}

export async function placeGuestOrder(page: Page) {
  await addFirstAvailableProduct(page);
  await goToCheckout(page);
  await fillCheckoutAndSubmit(page);
  return waitForOrderPage(page);
}
