# JS Aromas

Loja full-stack de velas aromáticas artesanais: catálogo, sacola, checkout (Pix e cartão via **Mercado Pago**) e painel em `/admin`.

Projeto de portfólio — demonstra entrega de produto ponta a ponta (storefront + pagamento + operação).

> Não versionar `.env.local`. Use `.env.example`.

## Stack

- TypeScript / TanStack Start (ou stack Next conforme branch)
- Supabase
- Mercado Pago
- Testes e2e (quando configurados)

## Como rodar

```bash
npm i
cp .env.example .env.local
npm run dev
```

Preencha `.env.local`. Operação do dia a dia: `OPERACAO.md`. Checklist de publicação: `GO_LIVE.md`.

## Destaques

- Fluxo de compra real (Pix/cartão)
- Painel administrativo
- Conteúdo e UX voltados a conversão

## Autor

João Felipe — [GitHub](https://github.com/JoaoFelipeDev) · [Portfólio](https://github.com/JoaoFelipeDev/screenshot-perfect)
