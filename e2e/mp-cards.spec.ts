import { test } from "@playwright/test";
import { MP_CARD_CASES, MP_PRIORITY_CASES } from "./fixtures/mp-cards";
import { assertReturnedWithStatus, payWithTestCard } from "./helpers/mp-checkout";
import { placeGuestOrder } from "./helpers/shop";

/**
 * Bateria contra o Checkout Pro sandbox.
 * Liga com: E2E_MP=1 npx playwright test e2e/mp-cards.spec.ts
 *
 * Precisa:
 * - /admin/config em modo teste com Access Token de teste
 * - Dev server em localhost:8080
 * - Webhook público NÃO é obrigatório para assertar o retorno do MP (query/status);
 *   o pedido na loja só vira "pago" depois do webhook (ou sync manual).
 */
const enabled = process.env["E2E_MP"] === "1";
const allCases = process.env["E2E_MP_ALL"] === "1";
const cases = allCases ? MP_CARD_CASES : MP_PRIORITY_CASES;
const describeMp = enabled ? test.describe : test.describe.skip;

describeMp("Mercado Pago — cartões de teste", () => {
  for (const scenario of cases) {
    test(`${scenario.code}: ${scenario.label}`, async ({ page }) => {
      test.setTimeout(180_000);
      await placeGuestOrder(page);
      await payWithTestCard(page, scenario);
      await assertReturnedWithStatus(page, scenario.expectedCollectionStatus);
    });
  }
});
