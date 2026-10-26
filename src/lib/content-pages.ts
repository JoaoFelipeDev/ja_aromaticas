import { company } from "@/lib/site";

export const pages = {
  sobre: {
    title: "Sobre nós",
    description: "JS Aromas: velas artesanais de cera vegetal e pavio de algodão.",
    body: [
      "A JS Aromas nasce do ofício lento: cera vegetal, pavio de algodão e essências escolhidas para transformar a casa em ritual.",
      "Vertemos em pequenos lotes, à mão, para que cada vela chegue com o mesmo cuidado com que foi feita.",
    ],
  },
  processo: {
    title: "Nosso processo",
    description: "Como as velas JS Aromas são feitas, do pavio à caixa.",
    body: [
      "Selecionamos a cera de soja, preparamos o pavio e vertemos em temperatura controlada.",
      "Cada lote cura com calma antes de ir para a caixa, o papel de seda e o laço dourado.",
    ],
  },
  sustentabilidade: {
    title: "Sustentabilidade",
    description: "Cera vegetal, queima limpa e embalagens pensadas para durar.",
    body: [
      "Usamos cera vegetal de queima limpa, pavio sem metais e vidros reutilizáveis.",
      "As caixas são feitas para guardar, presentear e permanecer — o contrário do descarte imediato.",
    ],
  },
  privacidade: {
    title: "Política de privacidade",
    description: "Como a JS Aromas trata dados pessoais, em conformidade com a LGPD.",
    body: [
      `Controladora: ${company.legalName}. Contato: ${company.email}.`,
      "Coletamos nome, e-mail, CPF, telefone e endereço para criar sua conta, entregar pedidos, emitir nota e cumprir obrigações legais. A compra rápida sem cadastro usa os mesmos dados, só para aquele pedido.",
      "Não vendemos os seus dados. Fornecedores de pagamento (Mercado Pago), hospedagem e e-mail tratam dados só para executar o serviço.",
      "Usamos cookies essenciais da sessão (conta e sacola). Em produção a hospedagem pode medir visitas de forma agregada.",
      "Você pode pedir acesso, correção ou exclusão pelo e-mail de contato. Guardamos pedidos pelo prazo fiscal.",
    ],
  },
  termos: {
    title: "Termos de uso",
    description: "Condições de compra na loja JS Aromas.",
    body: [
      "Ao criar uma conta ou fazer um pedido, você concorda com estes termos.",
      "Os preços valem no momento da confirmação do pedido. O pagamento é processado pelo Mercado Pago (Pix ou cartão).",
      "A entrega começa depois da confirmação do pagamento. Prazos dependem da UF e aparecem no checkout.",
    ],
  },
  trocas: {
    title: "Trocas e devoluções",
    description: "Direito de arrependimento em 7 dias, nos termos do CDC.",
    body: [
      "Você pode desistir da compra em até 7 dias corridos após o recebimento, pelo Código de Defesa do Consumidor.",
      "O produto deve estar sem uso, com a embalagem original. Velas acesas não são aceitas por higiene, salvo defeito.",
      `Para abrir um chamado, escreva para ${company.email} ou chame no WhatsApp ${company.whatsappDisplay}.`,
    ],
  },
  prazos: {
    title: "Prazos de entrega",
    description: "Frete por UF, grátis acima de R$ 299, pós-pagamento.",
    body: [
      "O prazo começa a contar após a confirmação do pagamento e a separação do pedido.",
      "Sul e Sudeste: em geral 3 a 10 dias úteis. Demais regiões: 6 a 18 dias úteis, conforme a tabela de frete no checkout.",
      "Frete grátis para pedidos a partir de R$ 299.",
    ],
  },
  cuidados: {
    title: "Cuidados com a vela",
    description: "Como acender e cuidar da sua vela JS Aromas.",
    body: [
      "Na primeira queima, deixe a superfície derreter até as bordas (cerca de 2 horas).",
      "Apara o pavio a 5 mm antes de cada uso. Não deixe a vela sozinha nem ao alcance de crianças.",
      "Apague com um apagador ou tampando o vidro — evite soprar para reduzir fuligem.",
    ],
  },
  contato: {
    title: "Contato",
    description: "Fale com a JS Aromas.",
    body: [
      `E-mail: ${company.email}`,
      `WhatsApp: ${company.whatsappDisplay}`,
      `Instagram: ${company.instagramHandle}`,
      `CNPJ: ${company.cnpj}`,
    ],
  },
} as const;
