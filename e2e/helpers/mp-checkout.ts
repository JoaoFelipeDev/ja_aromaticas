import { expect, type Page } from "@playwright/test";
import { MP_TEST_CARD, type MpCardCase } from "../fixtures/mp-cards";

async function typeByLabel(page: Page, label: string | RegExp, value: string) {
  const onPage = page.getByRole("textbox", { name: label });
  if (await onPage.isVisible({ timeout: 1_500 }).catch(() => false)) {
    await onPage.click();
    await onPage.fill("");
    await onPage.pressSequentially(value, { delay: 40 });
    return;
  }
  for (const frame of page.frames()) {
    const box = frame.getByRole("textbox", { name: label });
    if (await box.isVisible().catch(() => false)) {
      await box.click();
      await box.fill("");
      await box.pressSequentially(value, { delay: 40 });
      return;
    }
  }
  throw new Error(`Campo não encontrado: ${String(label)}`);
}

/**
 * Preenche o Checkout Pro do Mercado Pago (sandbox).
 * Campos sensíveis (número/CVV/vencimento) estão em iframes e precisam de digitação.
 */
export async function payWithTestCard(page: Page, scenario: MpCardCase) {
  await page.waitForURL(/mercadopago\.com|mercadolibre\.com/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /como você prefere pagar/i })).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole("button", { name: "Cartão Crédito ou pré-pago" }).click();
  await expect(page.getByRole("heading", { name: /preencha os dados do seu cartão/i })).toBeVisible({
    timeout: 30_000,
  });

  await typeByLabel(page, /número do cartão/i, MP_TEST_CARD.numberDisplay);
  await typeByLabel(page, /nome do titular/i, scenario.holder);
  await typeByLabel(page, /vencimento/i, "1130");
  await typeByLabel(page, /código de segurança/i, MP_TEST_CARD.cvv);

  const doc = page.getByRole("textbox", { name: /documento do titular/i });
  if (await doc.isVisible({ timeout: 3_000 }).catch(() => false)) {
    const value = scenario.document ?? "12345678909";
    await doc.click();
    await doc.fill("");
    await doc.pressSequentially(value, { delay: 30 });
  }

  await expect(page.getByText(/preencha este campo/i)).toHaveCount(0, { timeout: 10_000 });

  const continueBtn = page.getByRole("button", { name: /^continuar$/i });
  await expect(continueBtn).toBeEnabled({ timeout: 15_000 });
  await continueBtn.click();

  // Pode pedir parcelas / revisão antes de pagar.
  const pay = page.getByRole("button", { name: /^pagar/i });
  if (await pay.isVisible({ timeout: 15_000 }).catch(() => false)) {
    await pay.click();
  } else {
    const again = page.getByRole("button", { name: /^continuar$/i });
    if (await again.isVisible().catch(() => false)) await again.click();
    await page.getByRole("button", { name: /^pagar/i }).click({ timeout: 20_000 });
  }
}

export async function assertReturnedWithStatus(
  page: Page,
  expected: MpCardCase["expectedCollectionStatus"],
) {
  // Retorno pode ser o domínio canônico ou o deploy preview da Vercel.
  await page.waitForURL(/\/pedido\/|collection_status=|status=/, { timeout: 120_000 });
  const url = new URL(page.url());
  const status =
    url.searchParams.get("collection_status") ??
    url.searchParams.get("status") ??
    url.searchParams.get("payment_status");

  if (status) {
    if (expected === "approved") expect(["approved", "success"]).toContain(status);
    else if (expected === "pending" || expected === "in_process") {
      expect(["pending", "in_process"]).toContain(status);
    } else {
      expect(["rejected", "failure", "null", ""]).toContain(status);
    }
    return;
  }

  if (expected === "approved") {
    await expect(page.getByText(/pagamento confirmado|pago/i)).toBeVisible({ timeout: 20_000 });
  } else if (expected === "pending" || expected === "in_process") {
    await expect(page.getByText(/aguardando pagamento|pendente/i)).toBeVisible();
  } else {
    await expect(page.getByText(/recus|falha|cancel|aguardando pagamento/i)).toBeVisible();
  }
}
