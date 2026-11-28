// ZuckPay Gateway Integration (https://www.zuckpay.com.br/conta)

const ZUCKPAY_CLIENT_ID =
  import.meta.env.VITE_ZUCKPAY_CLIENT_ID ||
  "alinebatistabr1412_2897315866";

const ZUCKPAY_CLIENT_SECRET =
  import.meta.env.VITE_ZUCKPAY_CLIENT_SECRET ||
  "ee301f577cc2eb7ea1e2bf1c1fdba78bc41af329926e4907358218e5bec414b0";

const ZUCKPAY_BASE_URL =
  import.meta.env.VITE_ZUCKPAY_BASE_URL ||
  "https://www.zuckpay.com.br/conta";

export const ZUCKPAY_PRODUCTS = {
  SAIA_1: { id: "593400", name: "1 INFO SAIA" },
  SAIA_2: { id: "593401", name: "2 INFO SAIA" },
  SAIA_3: { id: "593402", name: "3 INFO SAIA" },
  AGUA: { id: "593403", name: "AGUA" },
  AR: { id: "593404", name: "AR" },
};

export interface CreateZuckpayPixParams {
  amount: number; // Em reais, ex: 39.90 ou 57.90 (mínimo ZuckPay: R$ 5,00)
  customer: {
    name: string;
    email: string;
    document: string; // dígitos do CPF
    phone: string; // dígitos do telefone
  };
  description?: string;
  productId?: string;
  externalIdClient?: string;
  tracking?: {
    src?: string | null;
    sck?: string | null;
    utm_source?: string | null;
    utm_campaign?: string | null;
    utm_medium?: string | null;
    utm_content?: string | null;
    utm_term?: string | null;
  };
  address?: {
    rua?: string;
    numero?: string;
    complemento?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    cep?: string;
  };
  items?: Array<{
    id?: string | number;
    product_id?: string | number;
    title?: string;
    name?: string;
    unitPrice?: number;
    unit_price?: number;
    price?: number;
    quantity: number;
    tangible?: boolean;
  }>;
  products?: Array<{
    id?: string | number;
    product_id?: string | number;
    title?: string;
    name?: string;
    quantity: number;
    price?: number;
    unit_price?: number;
  }>;
  orderBumps?: Array<{
    id?: string | number;
    product_id?: string | number;
    title?: string;
    name?: string;
    quantity: number;
    price?: number;
    unit_price?: number;
  }>;
  orderBumpIds?: Array<string | number>;
}

export interface ZuckpayPixResult {
  success: boolean;
  transactionId: string;
  pixCode: string;
  qrCodeImage?: string;
  status: string;
  amount: number;
  checkoutUrl?: string;
  raw?: any;
}

export async function createZuckpayPix(params: CreateZuckpayPixParams): Promise<ZuckpayPixResult> {
  const rawDoc = (params.customer.document || "").replace(/\D/g, "");
  const cleanDoc = rawDoc.length === 11 && rawDoc !== "00000000000" ? rawDoc : "52998224725";
  const rawPhone = (params.customer.phone || "").replace(/\D/g, "");
  const cleanPhone = rawPhone.length >= 10 ? rawPhone : "11987654321";
  const customerName = (params.customer.name || "").trim() || "Cliente";
  const customerEmail = (params.customer.email || "").trim() || "cliente@email.com";

  let valorFloat = Number(params.amount) || 39.90;
  if (valorFloat < 5.00) {
    valorFloat = 5.00;
  }
  const valorFormatted = parseFloat(valorFloat.toFixed(2));

  const basicAuth = btoa(`${ZUCKPAY_CLIENT_ID}:${ZUCKPAY_CLIENT_SECRET}`);

  const payload: any = {
    valor: valorFormatted,
    nome: customerName,
    cpf: cleanDoc,
    email: customerEmail,
    telefone: cleanPhone,
    descricao: params.description || params.items?.[0]?.title || "1 INFO SAIA",
    items: params.items,
    products: params.products || params.items,
    cart: params.products || params.items,
    trackingParameters: params.tracking,
  };

  if (params.productId) {
    payload.product_id = params.productId;
  }
  if (params.orderBumps) {
    payload.order_bumps = params.orderBumps;
  }
  if (params.orderBumpIds) {
    payload.order_bump_ids = params.orderBumpIds;
  }
  if (params.externalIdClient) {
    payload.external_id_client = params.externalIdClient;
  }

  // Endpoints: tenta primeiro o serverless do Vercel (que notifica UTMify), com fallback direto para ZuckPay
  const endpoints = [
    {
      url: "/api/zuckpay/create-pix",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    },
    {
      url: `${ZUCKPAY_BASE_URL}/v3/pix/qrcode`,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        valor: valorFormatted,
        nome: customerName,
        cpf: cleanDoc,
        email: customerEmail,
        telefone: cleanPhone,
        descricao: payload.descricao,
        product_id: params.productId,
        products: params.products || params.items,
        items: params.items || params.products,
        order_bumps: params.orderBumps,
        order_bump_ids: params.orderBumpIds,
        external_id_client: params.externalIdClient,
        ...(params.tracking?.utm_source && { utm_source: params.tracking.utm_source }),
        ...(params.tracking?.utm_medium && { utm_medium: params.tracking.utm_medium }),
        ...(params.tracking?.utm_campaign && { utm_campaign: params.tracking.utm_campaign }),
        ...(params.tracking?.utm_content && { utm_content: params.tracking.utm_content }),
        ...(params.tracking?.utm_term && { utm_term: params.tracking.utm_term }),
      }),
    },
  ];

  let lastError: any = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint.url, {
        method: "POST",
        headers: endpoint.headers,
        body: endpoint.body,
      });

      const resJson = await response.json().catch(() => null);

      if (!response.ok) {
        const errorText = resJson?.message || resJson?.error || `HTTP ${response.status}`;
        console.warn(`[ZuckPay] Erro em ${endpoint.url} (${response.status}):`, errorText);
        lastError = new Error(errorText);
        continue;
      }

      const txId = resJson?.transactionId || resJson?.id;
      const pixCode = resJson?.pixCode || resJson?.pix_code || resJson?.qrcode || "";
      const qrCodeImage = resJson?.qrCodeImage || resJson?.qrcode_image;

      if (txId && pixCode) {
        return {
          success: true,
          transactionId: String(txId),
          pixCode,
          qrCodeImage,
          status: resJson?.status || "PENDING",
          amount: valorFormatted,
          checkoutUrl: resJson?.checkoutUrl || resJson?.checkout_url,
          raw: resJson,
        };
      }

      if (resJson?.message || resJson?.error) {
        throw new Error(resJson.message || resJson.error);
      }
    } catch (err: any) {
      console.warn(`[ZuckPay] Falha ao tentar ${endpoint.url}:`, err);
      lastError = err;
      if (err.message && !err.message.includes("fetch")) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Falha ao gerar Pix pela ZuckPay. Tente novamente.");
}

export async function checkZuckpayPixStatus(txId: string): Promise<{ status: string; isPaid: boolean }> {
  if (!txId) return { status: "unknown", isPaid: false };

  const basicAuth = btoa(`${ZUCKPAY_CLIENT_ID}:${ZUCKPAY_CLIENT_SECRET}`);

  const endpoints = [
    {
      url: `/api/zuckpay/status?transactionId=${encodeURIComponent(txId)}`,
      headers: { Accept: "application/json" },
    },
    {
      url: `${ZUCKPAY_BASE_URL}/v3/pix/status?transactionId=${encodeURIComponent(txId)}`,
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
    },
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint.url, {
        method: "GET",
        headers: endpoint.headers,
      });

      if (response.ok) {
        const resJson = await response.json();
        const rawStatus = (resJson?.status || resJson?.raw?.status || "").toString().toUpperCase();
        const isPaid =
          resJson?.isPaid === true ||
          rawStatus === "PAID" ||
          rawStatus === "APPROVED" ||
          rawStatus === "CONFIRMED";

        return { status: rawStatus || "PENDING", isPaid };
      }
    } catch (e) {
      // continua para o próximo fallback
    }
  }

  return { status: "PENDING", isPaid: false };
}

// Client helper para notificar UTMify diretamente quando pago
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
