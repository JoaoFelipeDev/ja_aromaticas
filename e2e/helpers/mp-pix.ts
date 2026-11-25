import { expect, type Page } from "@playwright/test";

/**
 * No Checkout Pro sandbox: escolhe Pix.
 * Sem conta, muitas vezes o MP só mostra cartão — aí tenta login do comprador de teste
 * (MP_TEST_BUYER_USER / MP_TEST_BUYER_PASSWORD).
 */
export async function choosePixOnCheckoutPro(page: Page) {
  await page.waitForURL(/mercadopago\.com|mercadolibre\.com/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /como você prefere pagar/i })).toBeVisible({
    timeout: 30_000,
  });

  let pix = page.getByRole("button", { name: /pix/i });
  if (await pix.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
    await pix.first().click();
    return;
  }

  const user = process.env["MP_TEST_BUYER_USER"]?.trim();
  const pass = process.env["MP_TEST_BUYER_PASSWORD"]?.trim();
  if (!user || !pass) {
    throw new Error(
      "Pix não aparece para convidado neste sandbox. No Mercado Pago: Suas integrações → Contas de teste → Comprador, e rode com MP_TEST_BUYER_USER / MP_TEST_BUYER_PASSWORD. Também confira se a conta vendedora tem Pix habilitado.",
    );
  }

  await page.getByRole("button", { name: /entrar com a minha conta/i }).click();
  // Tela de login do MP (pode abrir na mesma página).
  const userField = page
    .getByRole("textbox", { name: /e-?mail|usu[aá]rio|telefone/i })
    .or(page.locator('input[name="user_id"], input[type="email"], input#user_id'));
  await expect(userField.first()).toBeVisible({ timeout: 30_000 });
  await userField.first().fill(user);

  const cont = page.getByRole("button", { name: /continuar|pr[oó]ximo/i });
  if (await cont.isVisible({ timeout: 3_000 }).catch(() => false)) await cont.click();

  const passField = page
    .getByRole("textbox", { name: /senha/i })
    .or(page.locator('input[type="password"]'));
  await expect(passField.first()).toBeVisible({ timeout: 20_000 });
  await passField.first().fill(pass);
  await page.getByRole("button", { name: /entrar|continuar|login/i }).last().click();

  // Depois do login, a lista de meios volta (agora com Pix).
  await expect(page.getByRole("heading", { name: /como você prefere pagar|escolha.*pagamento|pix/i }).first()).toBeVisible({
    timeout: 45_000,
  });
  pix = page.getByRole("button", { name: /pix/i });
  await expect(pix.first()).toBeVisible({ timeout: 30_000 });
  await pix.first().click();
}

export async function assertPixPendingScreen(page: Page) {
  // Pode pedir dados antes do QR.
  const email = page.getByRole("textbox", { name: /e-?mail/i });
  if (await email.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await email.fill(`pix.e2e.${Date.now()}@example.com`);
  }
  const doc = page.getByRole("textbox", { name: /cpf|documento/i });
  if (await doc.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await doc.fill("52998224725");
  }
  const cont = page.getByRole("button", { name: /continuar|gerar|pagar|confirmar/i });
  if (await cont.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await cont.click();
  }

  await expect(
    page
      .getByText(/qr\s*code|copia e cola|copiar c[oó]digo|escaneie|c[oó]digo pix|pix copia/i)
      .or(page.getByRole("img", { name: /qr|pix/i }))
      .first(),
  ).toBeVisible({ timeout: 60_000 });
}
