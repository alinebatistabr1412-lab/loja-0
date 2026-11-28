export const INVICTUS_PRODUCTS = {
  P1: { id: "prd_01m5kxh7zjrdys9xqf6z86xmvt", offerHash: "off_01m5kxh7zxvff29296d66aa04p", name: "1 PO" },
  P2: { id: "prd_01m6224ay057rnp7zdkganap9g", offerHash: "off_01m6224ayazyezhj4c4674d7jj", name: "2 PO" },
  P3: { id: "prd_01m6227sjjff8z38vez8h875zc", offerHash: "off_01m6227sjvnjzypz37v9adrfs2", name: "3 PO" },
  LM: { id: "prd_01m6f751a423nfqbegwy8s1seh", offerHash: "off_01m6f751aegdj7njcaebvdh3jf", name: "LM" },
};

export const INVICTUS_OFFERS = {
  P1: "off_01m5kxh7zxvff29296d66aa04p", // 1 Unidade
  P2: "off_01m6224ayazyezhj4c4674d7jj", // 2 Unidades
  P3: "off_01m6227sjvnjzypz37v9adrfs2", // 3 Unidades
  LM: "off_01m6f751aegdj7njcaebvdh3jf", // LM
};

export interface CreatePixParams {
  amount: number; // Em reais, ex: 39.90 ou 37.91
  customer: {
    name: string;
    email: string;
    document: string; // dígitos do CPF
    phone: string; // dígitos do telefone
  };
  offerHash?: string;
  description?: string;
  items?: Array<{
    offer_hash?: string;
    quantity: number;
    amount: number;
    title?: string;
    description?: string;
  }>;
  tracking?: {
    src?: string | null;
    sck?: string | null;
    utm_source?: string | null;
    utm_campaign?: string | null;
    utm_medium?: string | null;
    utm_content?: string | null;
    utm_term?: string | null;
  };
}

export interface InvictusPixResult {
  success: boolean;
  transactionId: string;
  pixCode: string;
  qrCodeBase64?: string;
  status: string;
  amount: number;
  raw?: any;
}

const VALID_OFFERS = new Set(Object.values(INVICTUS_OFFERS));

export function getOfferHash(priceOrLabel: number | string, fallbackHash?: string): string {
  if (fallbackHash && VALID_OFFERS.has(fallbackHash)) return fallbackHash;
  const str = String(priceOrLabel).toLowerCase();
  if (str.includes("03") || str.includes("69") || str.includes("48.93")) return INVICTUS_OFFERS.P3;
  if (str.includes("02") || str.includes("57") || str.includes("40.53")) return INVICTUS_OFFERS.P2;
  return INVICTUS_OFFERS.P1;
}

export async function createInvictusPix(params: CreatePixParams): Promise<InvictusPixResult> {
  const amountCents = Math.round(params.amount * 100);
  const cleanDoc = (params.customer.document || "").replace(/\D/g, "");
  const cleanPhone = (params.customer.phone || "").replace(/\D/g, "");

  const offerHash = params.offerHash || INVICTUS_OFFERS.P1;

  // Prepara itens conforme especificação da InvictusPay:
  // Cada item requer: description (ou title), quantity, amount (em centavos) e opcionalmente offer_hash
  const preparedItems = params.items && params.items.length > 0
    ? params.items.map((it) => ({
        description: it.description || it.title || "Produto",
        quantity: Number(it.quantity) || 1,
        amount: Math.round(Number(it.amount)),
        ...(it.offer_hash && VALID_OFFERS.has(it.offer_hash) && { offer_hash: it.offer_hash }),
      }))
    : [
        {
          description: params.description || "1 PO",
          quantity: 1,
          amount: amountCents,
          ...(offerHash && VALID_OFFERS.has(offerHash) && { offer_hash: offerHash }),
        },
      ];

  // Invictus exige: amount raiz == soma de items[].amount
  const totalItemsCents = preparedItems.reduce((acc, it) => acc + it.amount, 0);
  const finalAmountCents = preparedItems.length > 0 ? totalItemsCents : amountCents;

  const payload = {
    amount: finalAmountCents,
    paymentMethod: "pix",
    customer: {
      name: (params.customer.name || "").trim() || "Cliente Lojas Helmer",
      email: (params.customer.email || "").trim() || "cliente@email.com",
      document: cleanDoc,
      phone: cleanPhone,
    },
    items: preparedItems,
    pix: {
      expirationInSeconds: 1800,
    },
    description: params.description || "Pedido Lojas Helmer",
    tracking: params.tracking,
    metadata: params.tracking,
    ...(params.tracking?.utm_source && { utm_source: params.tracking.utm_source }),
    ...(params.tracking?.utm_medium && { utm_medium: params.tracking.utm_medium }),
    ...(params.tracking?.utm_campaign && { utm_campaign: params.tracking.utm_campaign }),
    ...(params.tracking?.utm_content && { utm_content: params.tracking.utm_content }),
    ...(params.tracking?.utm_term && { utm_term: params.tracking.utm_term }),
    ...(params.tracking?.src && { src: params.tracking.src }),
    ...(params.tracking?.sck && { sck: params.tracking.sck }),
  };

  // SEGURANÇA E ZERO CORS:
  // Todas as requisições passam exclusivamente pelo backend proxy /api/invictus/transactions.
  // Nunca chamamos a API externa da InvictusPay diretamente pelo navegador.
  const response = await fetch("/api/invictus/transactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const resJson = await response.json().catch(() => null);

  if (!response.ok) {
    const errorText = resJson?.error || resJson?.message || `Erro ${response.status} ao processar pagamento`;
    console.warn(`[InvictusPay] Erro em /api/invictus/transactions (${response.status}):`, errorText);
    throw new Error(errorText);
  }

  if (resJson?.success && resJson?.data) {
    const d = resJson.data;
    return {
      success: true,
      transactionId: d.id,
      pixCode: d.pix?.qr_code || "",
      qrCodeBase64: d.pix?.qr_code_base64 || undefined,
      status: d.status || "pending",
      amount: (d.amount || finalAmountCents) / 100,
      raw: d,
    };
  }

  if (resJson && (resJson.message || resJson.error)) {
    throw new Error(resJson.error || resJson.message);
  }

  throw new Error("Não foi possível gerar a cobrança Pix. Verifique os dados e tente novamente.");
}

export async function checkInvictusPixStatus(txId: string): Promise<{ status: string; isPaid: boolean }> {
  if (!txId) return { status: "unknown", isPaid: false };

  const endpoints = [
    `/api/invictus/status?id=${txId}`,
    `/api/invictus/transactions/${txId}`,
  ];

  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) continue;

      const resJson = await response.json().catch(() => null);
      const d = resJson?.data || resJson;
      const status = (d?.status || "").toLowerCase();

      return {
        status,
        isPaid: status === "paid" || status === "approved" || status === "completed",
      };
    } catch (_) {}
  }

  return { status: "unknown", isPaid: false };
}

// Client helper to notify UTMify directly when status turns paid
export async function notifyUtmifyPaidClient(txId: string, amount: number) {
  try {
    await fetch("/api/utmify/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: txId,
        status: "paid",
        totalPriceInCents: Math.round(amount * 100),
      }),
    });
  } catch (e) {
    console.warn("[UTMify] Aviso ao notificar UTMify paid no cliente:", e);
  }
}
