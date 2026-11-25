import { expect, test } from "@playwright/test";
import { addFirstAvailableProduct, goToCheckout, TEST_BUYER } from "./helpers/shop";

async function quoteForCep(page: import("@playwright/test").Page, cep: string) {
  await page.getByRole("textbox", { name: /^cep$/i }).fill(cep);
  const shipping = page.getByRole("group", { name: /transportadora/i });
  await expect(shipping).toBeVisible({ timeout: 30_000 });
  await expect(shipping.getByText(/cotação Melhor Envio|tabela da loja/i)).toBeVisible({
    timeout: 20_000,
  });
  const text = await shipping.innerText();
  const count = await shipping.getByRole("radio").count();
  return { text, count, fromMe: /Melhor Envio/i.test(text) };
}

test("checkout mostra cotação Melhor Envio ao vivo (CEP SP)", async ({ page }) => {
  await addFirstAvailableProduct(page);
  await goToCheckout(page);

  const quote = await quoteForCep(page, TEST_BUYER.zip);
  console.log(`SP frete_source=${quote.fromMe ? "melhor_envio" : "table"} options=${quote.count}`);
  console.log(quote.text.slice(0, 500));

  expect(quote.fromMe).toBe(true);
  expect(quote.count).toBeGreaterThanOrEqual(2);
  expect(quote.text).toMatch(/Correios|Jadlog|Loggi|LATAM|Azul|Total Express/i);
});

test("checkout recota ao trocar CEP (SP → RS)", async ({ page }) => {
  await addFirstAvailableProduct(page);
  await goToCheckout(page);

  const sp = await quoteForCep(page, "01310-100");
  expect(sp.fromMe).toBe(true);

  const rs = await quoteForCep(page, "95190-000");
  console.log(`RS frete_source=${rs.fromMe ? "melhor_envio" : "table"} options=${rs.count}`);
  expect(rs.fromMe).toBe(true);
  expect(rs.count).toBeGreaterThan(0);
});
