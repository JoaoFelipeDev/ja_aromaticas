import { describe, expect, it } from "vitest";
import {
  MANUAL_PAYMENT_METHODS,
  isManualPaymentMethod,
  manualPaymentLabel,
} from "@/lib/admin/manual-payment";

describe("pagamento manual do pedido", () => {
  it("reconhece só os valores da lista", () => {
    expect(isManualPaymentMethod("dinheiro")).toBe(true);
    expect(isManualPaymentMethod("transferencia")).toBe(true);
    expect(isManualPaymentMethod("pix")).toBe(false);
    expect(isManualPaymentMethod("master")).toBe(false);
  });

  it("mostra o rótulo certo e cai no valor cru se não for manual", () => {
    expect(manualPaymentLabel("dinheiro")).toBe("Dinheiro");
    expect(manualPaymentLabel("pix")).toBe("pix");
    expect(manualPaymentLabel(null)).toBe("—");
    expect(MANUAL_PAYMENT_METHODS.map((m) => m.account)).toEqual(["caixa", "caixa", "banco"]);
  });
});
