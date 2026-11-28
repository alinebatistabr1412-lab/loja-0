// Blackcat Gateway Integration (https://api.blackcatoficial.com/api)

const BLACKCAT_API_KEY =
  import.meta.env.VITE_BLACKCAT_API_KEY || "";

const BLACKCAT_BASE_URL =
  import.meta.env.VITE_BLACKCAT_API_URL ||
  "https://api.blackcatoficial.com/api";

export interface CreateBlackcatPixParams {
  amount: number; // Em reais, ex: 39.90 ou 57.90
  customer: {
    name: string;
    email: string;
    document: string; // apenas dígitos do CPF
    phone: string; // apenas dígitos do telefone
  };
  description?: string;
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
    title: string;
    unitPrice: number;
    quantity: number;
    tangible?: boolean;
  }>;
}

export interface BlackcatPixResult {
  success: boolean;
  transactionId: string;
  pixCode: string;
  qrCodeBase64?: string;
  status: string;
  amount: number;
  raw?: any;
}

export async function createBlackcatPix(params: CreateBlackcatPixParams): Promise<BlackcatPixResult> {
  const cleanDoc = (params.customer.document || "").replace(/\D/g, "");
  const cleanPhone = (params.customer.phone || "").replace(/\D/g, "");
  const amountCents = Math.round((Number(params.amount) || 0) * 100);

  const payload: any = {
    amount: amountCents,
    currency: "BRL",
    paymentMethod: "pix",
    items: params.items && params.items.length > 0
      ? params.items.map((it) => ({
          title: it.title,
          unitPrice: Math.round(it.unitPrice),
          quantity: it.quantity || 1,
          tangible: false,
        }))
      : [
          {
            title: params.description || "Ebook Saia",
            unitPrice: amountCents,
            quantity: 1,
            tangible: false,
          },
        ],
    customer: {
      name: (params.customer.name || "").trim() || "Cliente",
      email: (params.customer.email || "").trim() || "cliente@email.com",
      phone: cleanPhone || "11999999999",
      document: {
        number: cleanDoc,
        type: cleanDoc.length > 11 ? "cnpj" : "cpf",
      },
    },
    pix: {
      expiresInDays: 1,
    },
  };

  // Tracking UTMs
  if (params.tracking) {
    if (params.tracking.utm_source) payload.utm_source = params.tracking.utm_source;
    if (params.tracking.utm_medium) payload.utm_medium = params.tracking.utm_medium;
    if (params.tracking.utm_campaign) payload.utm_campaign = params.tracking.utm_campaign;
    if (params.tracking.utm_content) payload.utm_content = params.tracking.utm_content;
    if (params.tracking.utm_term) payload.utm_term = params.tracking.utm_term;
  }

  // Endpoints: primeiro tenta proxy interno Vercel (para disparar UTMify no server), fallback direto para Blackcat
  const endpoints = [
    {
      url: "/api/blackcat/create-sale",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ ...payload, trackingParameters: params.tracking }),
    },
    {
      url: `${BLACKCAT_BASE_URL}/sales/create-sale`,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-API-Key": BLACKCAT_API_KEY,
      },
      body: JSON.stringify(payload),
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
        console.warn(`[Blackcat] Erro em ${endpoint.url} (${response.status}):`, errorText);
        lastError = new Error(errorText);
        // Se for erro de validação de negócio da Blackcat, repassa direto
        if (resJson?.message && !endpoint.url.startsWith("/api")) {
          throw new Error(resJson.message);
        }
        continue;
      }

      if (resJson?.success && resJson?.data) {
        const d = resJson.data;
        const pData = d.paymentData || {};
        const pixCode = pData.copyPaste || pData.qrCode || "";

        return {
          success: true,
          transactionId: d.transactionId,
          pixCode,
          qrCodeBase64: pData.qrCodeBase64 || undefined,
          status: d.status || "PENDING",
          amount: (d.amount || amountCents) / 100,
          raw: d,
        };
      }

      if (resJson && (resJson.message || resJson.error)) {
        throw new Error(resJson.message || resJson.error);
      }
    } catch (err: any) {
      console.warn(`[Blackcat] Falha ao tentar ${endpoint.url}:`, err);
      lastError = err;
      if (err.message && !err.message.includes("fetch")) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Falha ao gerar Pix pela Blackcat. Tente novamente.");
}

export async function checkBlackcatPixStatus(txId: string): Promise<{ status: string; isPaid: boolean }> {
  if (!txId) return { status: "unknown", isPaid: false };

  const endpoints = [
    { url: `/api/blackcat/status?id=${txId}`, headers: { Accept: "application/json" } },
    {
      url: `${BLACKCAT_BASE_URL}/sales/${txId}/status`,
      headers: { Accept: "application/json", "X-API-Key": BLACKCAT_API_KEY },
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
        const status = (resJson?.data?.status || "").toString().toUpperCase();
        const isPaid = status === "PAID" || status === "APPROVED";
        return { status, isPaid };
      }
    } catch (e) {
      // continua para o próximo endpoint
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
