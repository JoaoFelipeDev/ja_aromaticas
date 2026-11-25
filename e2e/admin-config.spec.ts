import { expect, test } from "@playwright/test";

test("admin/config carrega ou pede login (não tela de erro)", async ({ page }) => {
  await page.goto("/admin/config", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/esta página não carregou/i);
  // Logado → configurações; deslogado → entrar / admin.
  expect(body).toMatch(/configurações|entrar|e-mail|senha|admin/i);
});
