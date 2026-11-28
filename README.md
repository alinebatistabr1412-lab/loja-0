# 🚀 PACOTE MODULAR DE CHECKOUT COM SUPABASE & APIS PIX

Este pacote contém **tudo o que você precisa** para plugar este checkout de alta conversão em qualquer outra aplicação sua, mantendo exatamente a mesma integração com o **Supabase** e todos os gateways de **PIX (InvictusPay, ZuckPay, PinguPag e BlackCat)**.

---

## 📁 ESTRUTURA DO PACOTE

```text
CHECKOUT_MODULAR_COMPLETO/
├── README.md                          # Este guia completo de instalação
├── .env.example                       # Variáveis de ambiente prontas para copiar
├── vercel.json                        # Rotas e rewrite rules para o Vercel
│
├── api/                               # BACKEND SERVERLESS (Zero CORS & Chaves Seguras)
│   ├── _utils/
│   │   └── utmify.js                  # Integração server-side com a UTMify
│   ├── invictus/                      # Gateway InvictusPay (Transações, Status)
│   │   ├── transactions.js
│   │   ├── status.js
│   │   └── [...path].js
│   ├── pingupag/                      # Gateway PinguPag (Create Pix, Status, Webhook)
│   │   ├── create-pix.js
│   │   ├── status.js
│   │   └── webhook.js
│   ├── zuckpay/                       # Gateway ZuckPay (Create Pix, Status, Webhook)
│   │   ├── create-pix.js
│   │   ├── status.js
│   │   └── webhook.js
│   ├── blackcat/                      # Gateway BlackCat (Create Sale, Status)
│   │   ├── create-sale.js
│   │   └── status.js
│   └── utmify/                        # Endpoint de disparo de pedidos UTMify
│       └── orders.js
│
├── supabase/                          # BANCO DE DADOS & EDGE FUNCTIONS
│   ├── schema_orders.sql              # Script SQL pronto para criar a tabela `orders`
│   ├── migrations/                    # Histórico de migrations
│   └── functions/                     # Supabase Edge Functions (save-external-order, etc.)
│       ├── save-external-order/
│       ├── generate-pix/
│       └── check-pix-status/
│
└── src/                               # FRONTEND REACT (Tailwind + TypeScript)
    ├── pages/
    │   └── CheckoutPage.tsx           # Checkout completo (4 Steps, Bumps, Pix, Cartão)
    ├── integrations/
    │   └── supabase/
    │       ├── client.ts              # Cliente Supabase configurado
    │       └── types.ts               # Tipagem TypeScript das tabelas
    ├── lib/
    │   ├── invictus.ts                # SDK do cliente InvictusPay
    │   ├── pingupag.ts                # SDK do cliente PinguPag
    │   ├── zuckpay.ts                 # SDK do cliente ZuckPay
    │   ├── blackcat.ts                # SDK do cliente BlackCat
    │   ├── pixels.ts                  # Tracking (Meta Pixel, Google, UTMify, UTMs)
    │   └── utils.ts                   # Utilitários de classe (cn, tailwind-merge)
    ├── contexts/
    │   └── CartContext.tsx            # Gerenciamento de itens do carrinho
    └── components/
        ├── EmailInput.tsx             # Input de e-mail com sugestão automática de domínio
        └── ui/                        # Componentes de interface (Button, Input, etc.)
```

---

## ⚡ GUIA DE INSTALAÇÃO EM UMA NOVA APLICAÇÃO (5 PASSOS)

### Passo 1: Instalar as Dependências no seu Novo Projeto

Execute no terminal do seu novo projeto:

```bash
npm install @supabase/supabase-js qrcode lucide-react clsx tailwind-merge
npm install -D @types/qrcode
```

---

### Passo 2: Copiar os Arquivos

1. Copie a pasta `api/` para a raiz do seu projeto.
2. Copie os arquivos da pasta `src/` para a respectiva pasta `src/` do seu projeto.
3. Copie o arquivo `vercel.json` para a raiz do projeto (para que o Vercel roteie os endpoints serverless).

---

### Passo 3: Configurar o Supabase

1. Abra o painel do seu Supabase (`https://supabase.com/dashboard`).
2. Acesse o **SQL Editor** do seu projeto.
3. Abra o arquivo `supabase/schema_orders.sql` deste pacote, copie todo o conteúdo e execute no SQL Editor.
   * Isso criará a tabela `orders` com todas as colunas necessárias, RLS liberado para inserção e índices de performance.

---

### Passo 4: Configurar as Variáveis de Ambiente (`.env`)

Crie ou atualize o arquivo `.env` na raiz do seu projeto com os valores do arquivo `.env.example`:

```env
# Supabase
VITE_SUPABASE_URL="https://ldkefcuftctfjkgrszav.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_7gG76_7lXSOpLKpbegLUYQ_OTzNaAEV"
VITE_SUPABASE_PROJECT_ID="ldkefcuftctfjkgrszav"

# InvictusPay
VITE_INVICTUS_API_KEY="sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON"
INVICTUS_API_KEY="sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON"
VITE_INVICTUS_API_URL="https://api.invictuspayv2.com.br/api/v1"

# UTMify (Opcional se usar rastreamento)
UTMIFY_API_KEY="your_utmify_api_key_here"
```

---

### Passo 5: Selecionar o Gateway Ativo no Checkout

No topo de `src/pages/CheckoutPage.tsx` (linha ~222), você pode escolher qual gateway quer rodar com apenas uma linha:

```typescript
// Opções disponíveis: "invictus" | "pingupag" | "zuckpay" | "blackcat"
const ACTIVE_GATEWAY: "pingupag" | "zuckpay" | "invictus" | "blackcat" = "invictus";
```

Pronto! Ao selecionar `"invictus"`, o checkout vai:
1. Salvar os dados e o status no seu **Supabase** na tabela `orders`;
2. Chamar o backend seguro `/api/invictus/transactions`;
3. Gerar o QR Code e o Pix Copia e Cola na tela do cliente sem travar e livre de erro de CORS;
4. Monitorar o pagamento automaticamente a cada 3 segundos;
5. Disparar a conversão para a UTMify e para o Pixel de anúncios quando for pago!
