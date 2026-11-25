import { expect, test } from "@playwright/test";
import { addFirstAvailableProduct, goToCheckout, TEST_BUYER } from "./helpers/shop";

test("checkout cotação Melhor Envio ou fallback da tabela", async ({ page }) => {
  await addFirstAvailableProduct(page);
  await goToCheckout(page);

  await page.getByRole("textbox", { name: /^cep$/i }).fill(TEST_BUYER.zip);

  const shipping = page.getByRole("group", { name: /transportadora/i });
  await expect(shipping).toBeVisible({ timeout: 30_000 });

  const label = shipping.locator("legend, p, span, div").filter({ hasText: /cotação Melhor Envio|tabela da loja/i });
  await expect(label.first()).toBeVisible({ timeout: 20_000 });

  const sourceText = await shipping.innerText();
  const options = shipping.getByRole("radio");
  await expect(options.first()).toBeVisible();
  const count = await options.count();
  expect(count).toBeGreaterThan(0);

  // Loga no report o que a loja usou (ME ao vivo vs tabela).
  console.log(`frete_source=${/Melhor Envio/i.test(sourceText) ? "melhor_envio" : "table"} options=${count}`);
  console.log(sourceText.slice(0, 400));

  expect(/Melhor Envio|tabela da loja/i.test(sourceText)).toBeTruthy();
});
