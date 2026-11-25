import { expect, test } from "@playwright/test";
import {
  addFirstAvailableProduct,
  fillCheckoutAndSubmit,
  goToCheckout,
  waitForOrderPage,
} from "./helpers/shop";

test.describe("Compra na loja (HML)", () => {
  test("adiciona produto, finaliza checkout e chega no pedido ou no Mercado Pago", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await addFirstAvailableProduct(page);
    await goToCheckout(page);
    await fillCheckoutAndSubmit(page);
    const result = await waitForOrderPage(page);

    if (result === "mp-redirect") {
      expect(page.url()).toMatch(/mercadopago|mercadolibre/i);
      return;
    }

    await expect(page.getByText(/aguardando pagamento|pedido|pagar/i).first()).toBeVisible();
    expect(result).toMatch(/^[0-9a-f-]{8,}$/i);
  });

  test("com token de teste, abre o Checkout Pro do Mercado Pago", async ({ page }) => {
    test.setTimeout(180_000);
    await addFirstAvailableProduct(page);
    await goToCheckout(page);
    await fillCheckoutAndSubmit(page);
    await waitForOrderPage(page);

    if (/mercadopago\.com|mercadolibre\.com/i.test(page.url())) {
      await expect(page.getByText(/como você prefere pagar|sandbox|detalhes do pagamento/i).first()).toBeVisible({
        timeout: 30_000,
      });
      return;
    }

    const payLink = page.getByRole("link", { name: /pagar com pix ou cartão/i });
    await expect(
      payLink,
      "Mercado Pago sem payment_url na HML — confira /admin/config (modo teste + Access Token de teste).",
    ).toBeVisible({ timeout: 15_000 });
    await payLink.click();
    await page.waitForURL(/mercadopago\.com|mercadolibre\.com/, { timeout: 60_000 });
  });
});
