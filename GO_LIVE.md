# Checklist de publicação

## Variáveis na Vercel

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SITE_URL` (domínio final, sem barra no fim)
- `SUPABASE_SERVICE_ROLE_KEY`
- `MP_ACCESS_TOKEN` (opcional se o token já estiver em `/admin/config`)
- `MP_WEBHOOK_SECRET` (opcional se o segredo já estiver em `/admin/config`)
- `RESEND_API_KEY`
- `RESEND_FROM`
- `LOJA_EMAIL`
- `ORDERS_WEBHOOK_SECRET`

Nunca use prefixo `VITE_` nas chaves secretas.

## Supabase Auth

Em Authentication → URL configuration:

- Site URL = `VITE_SITE_URL`
- Redirect URLs: `https://SEU-DOMINIO/**` e `https://SEU-DOMINIO/redefinir`

## Domínio

Aponte o domínio próprio para o projeto da Vercel (HTTPS automático). Atualize `VITE_SITE_URL`, `robots.txt` (sitemap) e as URLs do Mercado Pago.

## Teste de ponta a ponta (modo teste do Mercado Pago)

1. Criar conta e confirmar o e-mail.
2. Comprar uma vela abaixo de R$ 299 e conferir o frete da UF.
3. Pagar com Pix de teste e ver o pedido ir para **Pago**.
4. Pagar com cartão de teste.
5. Conferir e-mail de pedido e de pagamento.
6. Marcar como **enviado** no `/admin` com rastreio e conferir o e-mail.
7. Aplicar o cupom `BEMVINDA` no checkout.
8. Reivindicar o painel em `/admin/acesso` com a conta da dona.
9. Cancelar um pedido de teste e ver o estoque voltar.

Só então troque o token do Mercado Pago para produção.

## Analytics e erros

- No projeto da Vercel, ligue **Analytics** e **Speed Insights**.
- Opcional: crie um projeto no Sentry e acompanhe falhas de produção.
- O aviso de cookies da loja cobre sessão e a medição da hospedagem.

## Auth

O login na loja trava 60 segundos após 5 tentativas falhas. O Supabase Auth também limita tentativas no servidor. Confirme SMTP próprio (Resend ou similar) para o e-mail de cadastro não cair em spam.
