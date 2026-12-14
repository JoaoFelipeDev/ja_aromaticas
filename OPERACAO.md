# Operação da loja

O dia a dia da JS Aromas é no painel **`/admin`**. O [Studio](https://supabase.com/dashboard/project/yrwprbspumdhmuxkooaa) vira exceção (Auth, backups, webhooks).

## Primeiro acesso

1. Entre com a conta da dona da loja.
2. Abra `/admin`. Se ainda não existe administrador, use **Reivindicar painel** em `/admin/acesso`.
3. O papel fica em `app_metadata.role = admin` (nunca no cadastro público). Depois do primeiro, quem já é admin marca outro no SQL:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'dona@jsaromas.com.br';
```

A sessão precisa ser renovada depois dessa marcação.

## Painel

| Página | Uso |
| --- | --- |
| `/admin` | Receita, custo, lucro, gastos, estoque investido e alertas |
| `/admin/pedidos` | Status, rastreio, cancelamento; **+ Novo pedido** para venda WhatsApp já paga (cai no Financeiro) |
| `/admin/orcamentos` | Empresas que falam fora do site: itens, preço especial, envio e conversão em pedido |
| `/admin/produtos` | Catálogo, fotos no bucket `produtos`, estoque e custo |
| `/admin/insumos` | Insumos, categorias, unidades, ficha técnica e produção de lote (tudo com editar e apagar) |
| `/admin/compras` | Compra de insumo (cera, vidro) e gastos gerais (impressora, guilhotina, anúncio) |
| `/admin/financeiro` | Fluxo de caixa, contas a pagar/receber, lançamentos avulsos e relatórios |
| `/admin/cupons` | Percentual, valor fixo ou frete grátis |
| `/admin/conteudo` | Textos das páginas, benefícios, depoimentos |
| `/admin/config` | Empresa, hero, campanhas, frete grátis, Mercado Pago, **Melhor Envio** |

## Financeiro

Pedido pago, compra de insumo e gasto geral já viram lançamento sozinhos. Não lance de novo.

- **Fluxo de caixa:** saldo por conta (Caixa, Mercado Pago, Banco) no período, realizado e previsto.
- **Contas a pagar / receber:** o que ainda está aberto. Avulso (aluguel, contador) se lança aqui; **Dar baixa** escolhe a conta, a data e um comprovante opcional.
- **Lançamentos:** extrato único, com CSV.
- **Relatórios:** DRE simples, extrato da conta e o que venceu sem baixa.
- **Configurações:** contas e categorias. Saldo inicial é o valor no banco no começo (caderninho). Não é checkout e não se conecta ao Nubank. Para o Nubank, edite a conta Banco — não crie outra. Se a conta já tem movimento, desative em vez de apagar.

Comprovantes ficam no bucket privado `financeiro`.

## Compras vs gastos

- **Insumo:** cera, essência, pavio, vidro. Cadastre em Insumos e lance a nota em Compras de insumos. Categoria e unidade também se cadastram, editam e apagam nessa tela. Dá para editar e apagar o cadastro; se já tiver compra lançada, o painel bloqueia para não perder o histórico. Compra lançada errada se apaga na lista — o estoque volta; se o material já foi usado na produção, o painel bloqueia.
- **Gasto:** impressora, guilhotina, anúncio, taxa do cartão. Aba Gastos gerais, categoria equipamento / marketing / taxas.
- **Produto:** o que vai à vitrine. Não use Produtos para lançar máquina da loja.

## Estoque

- Venda baixa estoque do produto e grava `stock_moves`.
- Cancelamento devolve estoque.
- **Produzir lote** baixa insumos da ficha, soma o estoque da vela e atualiza o custo de produção.
- Ajuste manual no produto exige motivo.

## Campanhas da home

Em **Config → Campanhas da home**: foto larga, título, para onde o clique leva, e datas. Use para Natal, Dia das Crianças, Dia das Mães. Várias fotos viram carrossel com pontinhos. Fora do período (ou desligada), some e volta o hero da boutique.

## Pedidos e e-mail de envio

No painel, ao marcar **enviado** com rastreio, o e-mail sai direto. O webhook `x-loja-secret` em `/api/loja/pedido` continua opcional.

Status: `aguardando_pagamento` → `pago` → `em_separacao` → `enviado` → `entregue`.

## Orçamentos B2B

Empresa, visita ou venda off-line (velvet natalina, personalizado): abra **Orçamentos**, monte os itens com preço especial e envie. Pode pegar do catálogo, usar **item avulso** (nome, quantidade e preço, sem cadastrar na vitrine) ou **montar com insumos**: escolhe vidro, cera (em gramas), essência, pavio, enfeite — cada um com o custo já cadastrado em Insumos —, soma tudo e aplica uma margem de lucro para sair o preço final, sem precisar criar produto novo. **PDF no WhatsApp** abre o Share com o arquivo; escolha WhatsApp para enviar. Se aceitarem, **Gerar pedido e pagamento**. O pedido aparece em Pedidos com link do Mercado Pago. Se o estoque não cobrir a quantidade (encomenda de 100, 1000…), o pedido sai mesmo assim: reserva o que houver e avisa o restante a produzir. Item avulso e item montado com insumos não baixam estoque. CPF ou CNPJ e endereço são obrigatórios para converter. Sem `RESEND_API_KEY`, use WhatsApp ou PDF.

Pedido pago fora do site (Pix direto, dinheiro na entrega): ao marcar **Pago** em Pedidos, escolha **Dinheiro**, **Pix (direto)** ou **Transferência bancária** — cai em Caixa ou Banco no financeiro, em vez de aparecer como Mercado Pago.

## Pagamento

Os tokens ficam em **`/admin/config` → Pagamento da loja (Mercado Pago)**. Não vão em Financeiro nem no caderninho do Nubank.

No Mercado Pago (Sua integração → Credenciais):

1. Cole o Access Token de **teste** (`TEST-…`) e o de **produção** (`APP_USR-…`).
2. Escolha Teste ou Produção na mesma tela. Só um vale por vez.
3. Checkout da loja: Pix, crédito e débito. Sem assinatura/recorrência.
4. No Mercado Pago, webhook de pagamentos: `https://SEU-DOMINIO/api/mercadopago/webhook`.
5. URLs de retorno: `/pedido/{id}`.

A **estimativa de taxa (%)** só entra no dashboard. Não é a taxa cobrada da cliente. Se o painel estiver vazio, o servidor ainda aceita `MP_ACCESS_TOKEN` no ambiente.

## Frete (Melhor Envio)

Uma conta, um token, várias transportadoras no checkout. Em **`/admin/config` → Frete (Melhor Envio)**:

1. No Melhor Envio (menu esquerdo): **Integrações → Permissões de Acesso**.
2. **Gerar novo token** → concorde → nomeie (ex.: JS Aromas) → **Selecionar todos** → Gerar token → **Copiar token** (só aparece uma vez).
3. Cole em `/admin/config` → Frete (Melhor Envio). Em produção use o token da conta normal; para testes da API, o sandbox do Melhor Envio (se tiver) vai no campo Sandbox. Escolha Sandbox ou Produção — só um vale por vez.
4. CEP de origem: o cadastrado em Empresa (Config).
5. O checkout da loja usa **somente** Melhor Envio. Sem token ou se a API falhar, não há frete na tela até voltar a cotação.

Cotação ao vivo via `POST /api/v2/me/shipment/calculate`. Etiquetas/compra de frete no Melhor Envio vêm depois; por enquanto só cotação e valor no pedido.

### Testes Playwright (compra)

Por padrão batem na HML `https://ja-aromaticas.vercel.app` (painel `/admin/config` em **modo teste**):

- `npm run test:e2e` — sacola → checkout → página do pedido (e redireciona ao MP se o token de teste estiver ok).
- `E2E_MP=1 npm run test:e2e:pix` — Pix no Checkout Pro (QR / copia-e-cola).
- `E2E_MP=1 npm run test:e2e:mp` — cartões prioritários + Pix.
- `E2E_MP=1 E2E_MP_ALL=1 npm run test:e2e:mp` — inclui FUND, SECU, EXPI, FORM.
- Local: `PLAYWRIGHT_BASE_URL=http://localhost:8080 npm run test:e2e`.

No sandbox do Checkout Pro, **Pix muitas vezes não aparece para convidado** (só cartão). Para testar Pix: em Suas integrações → Contas de teste → **Comprador**, use usuário/senha com `MP_TEST_BUYER_USER` e `MP_TEST_BUYER_PASSWORD`. A conta vendedora também precisa ter Pix habilitado.

Na Vercel (HML) o checkout de convidado precisa de `SUPABASE_SERVICE_ROLE_KEY` (só servidor, nunca `VITE_`). Sem isso o pedido não grava. Token do Mercado Pago de teste fica em `/admin/config`. Webhook: `https://ja-aromaticas.vercel.app/api/mercadopago/webhook`.

## Backups

No projeto, ligue **Backups** do plano. Exporte `orders` e `order_items` periodicamente.

## E-mail de cadastro

Em **Authentication → SMTP**, configure um remetente próprio. Mantenha a confirmação de e-mail ligada.
