/**
 * Cartões e titulares de teste do Mercado Pago (BR).
 * O resultado do pagamento vem do NOME DO TITULAR, não do número do cartão.
 * @see https://www.mercadopago.com.br/developers/pt/docs/your-integrations/test/cards
 */
export const MP_TEST_CARD = {
  brand: "Mastercard",
  number: "5480832801033311",
  numberDisplay: "5480 8328 0103 3311",
  expiry: "11/30",
  cvv: "123",
} as const;

export type MpCardCase = {
  code: string;
  label: string;
  /** Nome do titular que força o status no sandbox. */
  holder: string;
  document?: string;
  /** Status esperado na API / query de retorno do Checkout Pro. */
  expectedCollectionStatus: "approved" | "pending" | "rejected" | "in_process";
  /** Status do pedido na loja depois do webhook. */
  expectedOrderStatus: "pago" | "aguardando_pagamento" | "cancelado";
  priority: boolean;
};

export const MP_CARD_CASES: MpCardCase[] = [
  {
    code: "APRO",
    label: "Pagamento aprovado",
    holder: "APRO",
    document: "12345678909",
    expectedCollectionStatus: "approved",
    expectedOrderStatus: "pago",
    priority: true,
  },
  {
    code: "OTHE",
    label: "Recusado por erro geral",
    holder: "OTHE",
    document: "12345678909",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: true,
  },
  {
    code: "CONT",
    label: "Pagamento pendente",
    holder: "CONT",
    expectedCollectionStatus: "pending",
    expectedOrderStatus: "aguardando_pagamento",
    priority: true,
  },
  {
    code: "CALL",
    label: "Recusado com validação para autorizar",
    holder: "CALL",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: true,
  },
  {
    code: "FUND",
    label: "Recusado por quantia insuficiente",
    holder: "FUND",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: false,
  },
  {
    code: "SECU",
    label: "Recusado por código de segurança inválido",
    holder: "SECU",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: false,
  },
  {
    code: "EXPI",
    label: "Recusado por problema com a data de vencimento",
    holder: "EXPI",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: false,
  },
  {
    code: "FORM",
    label: "Recusado por erro no formulário",
    holder: "FORM",
    expectedCollectionStatus: "rejected",
    expectedOrderStatus: "cancelado",
    priority: false,
  },
];

export const MP_PRIORITY_CASES = MP_CARD_CASES.filter((item) => item.priority);
