import { expect, test } from "@playwright/test";
import { assertPixPendingScreen, choosePixOnCheckoutPro } from "./helpers/mp-pix";
import { placeGuestOrder } from "./helpers/shop";

/**
 * Pix no Checkout Pro (sandbox).
 * Liga com: E2E_MP=1 npx playwright test e2e/mp-pix.spec.ts
 */
const enabled = process.env["E2E_MP"] === "1";
const describeMp = enabled ? test.describe : test.describe.skip;

describeMp("Mercado Pago — Pix", () => {
  test("abre o Checkout Pro e mostra a cobrança Pix (QR / copia-e-cola)", async ({ page }) => {
    test.setTimeout(180_000);
    const result = await placeGuestOrder(page);
    expect(result === "mp-redirect" || typeof result === "string").toBeTruthy();

    if (!/mercadopago|mercadolibre/i.test(page.url())) {
      const pay = page.getByRole("link", { name: /pagar com pix ou cartão/i });
      await expect(pay).toBeVisible({ timeout: 20_000 });
      await pay.click();
    }

    await choosePixOnCheckoutPro(page);
    await assertPixPendingScreen(page);
  });
});
