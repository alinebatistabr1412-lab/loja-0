// PinguPag Gateway Client Integration

export const PINGUPAG_PRODUCTS = {
  MAIN: { hash: "prod_d2528d90e717e0c2", name: "info Saia de Trico" },
};

export interface CreatePinguPixParams {
  amount: number; // Em reais (ex: 39.90 ou 56.80)
  amountCents?: number;
  productHash?: string;
  customer?: {
    name?: string;
    email?: string;
    document?: string;
    phone?: string;
  };
  tracking?: {
    src?: string | null;
    sck?: string | null;
    utm_source?: string | null;
    utm_campaign?: string | null;
    utm_medium?: string | null;
    utm_content?: string | null;
    utm_term?: string | null;
  };
  items?: Array<{
    title: string;
    unitPrice: number;
    quantity: number;
    tangible?: boolean;
  }>;
  products?: Array<any>;
}

export interface PinguPixResult {
  success: boolean;
  transactionId: string;
  externalId: string;
  pixCode: string;
  qrCodeImage?: string | null;
  status: string;
  amount: number;
  raw?: any;
}

export async function createPinguPix(params: CreatePinguPixParams): Promise<PinguPixResult> {
  const valorFloat = Number(params.amount) || 39.90;
  const amountCents = params.amountCents || Math.round(valorFloat * 100);

  const payload = {
    amountCents: amountCents,
    productHash: params.productHash || PINGUPAG_PRODUCTS.MAIN.hash,
    customer: params.customer,
    tracking: params.tracking,
    trackingParameters: params.tracking,
    items: params.items,
    products: params.products,
  };

  const response = await fetch("/api/pingupag/create-pix", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const resJson = await response.json().catch(() => null);

  if (!response.ok || !resJson?.success) {
    const errorMsg = resJson?.error || resJson?.message || `HTTP ${response.status}`;
    console.error("[PinguPag] Erro ao criar Pix:", errorMsg);
    throw new Error(errorMsg);
  }

  return {
    success: true,
    transactionId: String(resJson.transactionId || resJson.externalId),
    externalId: String(resJson.externalId || resJson.transactionId),
    pixCode: resJson.pixCode,
    qrCodeImage: resJson.qrCodeImage,
    status: resJson.status || "pending",
    amount: resJson.amount || valorFloat,
    raw: resJson.raw,
  };
}

export async function checkPinguPixStatus(
  hashOrTxId: string,
  tracking?: Record<string, any> | null
): Promise<{
  status: string;
  isPaid: boolean;
  redirect_url?: string;
}> {
  if (!hashOrTxId) return { status: "unknown", isPaid: false };

  try {
    const params = new URLSearchParams();
    params.set("hash", hashOrTxId);
    if (tracking) {
      if (tracking.utm_source) params.set("utm_source", tracking.utm_source);
      if (tracking.utm_campaign) params.set("utm_campaign", tracking.utm_campaign);
      if (tracking.utm_medium) params.set("utm_medium", tracking.utm_medium);
      if (tracking.utm_content) params.set("utm_content", tracking.utm_content);
      if (tracking.utm_term) params.set("utm_term", tracking.utm_term);
      if (tracking.src) params.set("src", tracking.src);
      if (tracking.sck) params.set("sck", tracking.sck);
    }
    const response = await fetch(`/api/pingupag/status?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      return { status: "pending", isPaid: false };
    }

    return {
      status: data.status || "pending",
      isPaid: Boolean(data.isPaid || data.status === "paid"),
      redirect_url: data.redirect_url,
    };
  } catch (err) {
    console.warn("[PinguPag] Erro polling status:", err);
    return { status: "pending", isPaid: false };
  }
}

export async function notifyUtmifyPaidPingu(
  txId: string,
  valorReais: number,
  tracking?: any,
  products?: any
) {
  try {
    await fetch("/api/utmify/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: String(txId),
        status: "paid",
        totalPriceInCents: Math.round(valorReais * 100),
        productId: "prod_d2528d90e717e0c2",
        productName: "info Saia de Trico",
        trackingParameters: tracking || {},
        products: products || [
          {
            id: "prod_d2528d90e717e0c2",
            name: "info Saia de Trico",
            planId: null,
            planName: null,
            quantity: 1,
            priceInCents: Math.round(valorReais * 100),
          },
        ],
      }),
    });
  } catch (_) {}
}

