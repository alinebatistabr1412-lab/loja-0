// Helper to dispatch orders to UTMify API (https://api.utmify.com.br/api-credentials/orders)
export const UTMIFY_ORDERS_URL = "https://api.utmify.com.br/api-credentials/orders";

export function nowUtcSql() {
  return new Date().toISOString().replace("T", " ").replace(/\.\d+Z$/, "");
}

// In-memory set to prevent duplicate notifications (orderId:status) in same runtime
const notifiedOrdersSet = new Set();

export function hasNotifiedOrder(orderId, status) {
  if (!orderId || !status) return false;
  return notifiedOrdersSet.has(`${orderId}:${status}`);
}

export function markNotifiedOrder(orderId, status) {
  if (!orderId || !status) return;
  notifiedOrdersSet.add(`${orderId}:${status}`);
}

export function normalizeUtmifyProducts(products, fallbackId, fallbackName, fallbackPriceCents) {
  if (Array.isArray(products) && products.length > 0) {
    return products.map((item, idx) => ({
      id: String(item?.id || fallbackId || `prod_${idx + 1}`),
      name: String(item?.name || item?.title || fallbackName || "PoupeGás"),
      planId: item?.planId !== undefined ? item.planId : null,
      planName: item?.planName !== undefined ? item.planName : null,
      quantity: Math.max(1, Number(item?.quantity) || 1),
      priceInCents: Math.round(Number(item?.priceInCents ?? item?.amount ?? fallbackPriceCents) || 0),
    }));
  }
  return [
    {
      id: String(fallbackId || "prd_01m5kxh7zjrdys9xqf6z86xmvt"),
      name: String(fallbackName || "1 PO"),
      planId: null,
      planName: null,
      quantity: 1,
      priceInCents: Math.round(Number(fallbackPriceCents) || 0),
    },
  ];
}

export async function sendUtmifyOrder({
  orderId,
  status = "waiting_payment", // "waiting_payment" | "paid"
  customer = {},
  amountCents = 0,
  productName = "1 PO",
  productId = "prd_01m5kxh7zjrdys9xqf6z86xmvt",
  products = null,
  trackingParameters = {},
  ip = null,
  isTest = false,
}) {
  const utmifyApiKey =
    process.env.UTMIFY_API_KEY ||
    process.env.VITE_UTMIFY_API_KEY;

  if (!utmifyApiKey) {
    console.warn("[UTMify] Aviso: UTMIFY_API_KEY não configurada no ambiente. Adicione em Environment Variables na Vercel.");
    return { success: false, reason: "missing_api_key" };
  }

  if (orderId && hasNotifiedOrder(orderId, status)) {
    return { success: true, reason: `already_notified_${status}` };
  }
  if (orderId) {
    markNotifiedOrder(orderId, status);
  }

  const cleanPhone = (customer?.phone || "").replace(/\D/g, "");
  const cleanDoc = (customer?.document || "").replace(/\D/g, "");
  const normalizedProducts = normalizeUtmifyProducts(products, productId || orderId, productName, amountCents);
  const sumProductsCents = normalizedProducts.reduce((acc, p) => acc + (Number(p.priceInCents) || 0), 0);
  const valorCentavos = Math.round(Number(amountCents) || 0) || sumProductsCents;

  const payload = {
    orderId: String(orderId),
    platform: "Checkout Proprio",
    paymentMethod: "pix",
    status: status,
    createdAt: nowUtcSql(),
    approvedDate: status === "paid" ? nowUtcSql() : null,
    refundedAt: null,
    customer: {
      name: customer?.name || "Cliente",
      email: customer?.email || "cliente@email.com",
      phone: cleanPhone || null,
      document: cleanDoc || null,
      country: "BR",
      ip: ip || "177.100.50.25",
    },
    products: normalizedProducts,
    trackingParameters: {
      src: trackingParameters?.src || trackingParameters?.utm_source || null,
      sck: trackingParameters?.sck || trackingParameters?.xcod || null,
      utm_source: trackingParameters?.utm_source || null,
      utm_campaign: trackingParameters?.utm_campaign || null,
      utm_medium: trackingParameters?.utm_medium || null,
      utm_content: trackingParameters?.utm_content || null,
      utm_term: trackingParameters?.utm_term || null,
    },
    commission: {
      totalPriceInCents: valorCentavos,
      gatewayFeeInCents: 0,
      userCommissionInCents: valorCentavos,
      currency: "BRL",
    },
    isTest: Boolean(isTest),
  };

  try {
    console.log(`[UTMify] Disparando ordem ${orderId} (${status}) para UTMify...`);
    const res = await fetch(UTMIFY_ORDERS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-token": utmifyApiKey,
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await res.text();
    console.log(`[UTMify] Resposta (${res.status}): ${bodyText}`);
    return { success: res.ok, status: res.status, body: bodyText };
  } catch (err) {
    console.error(`[UTMify] Erro no envio de pedido ${orderId}:`, err);
    return { success: false, error: err.message };
  }
}
