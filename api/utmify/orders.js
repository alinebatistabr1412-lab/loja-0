// Vercel Serverless Function to dispatch orders to UTMify
import {
  UTMIFY_ORDERS_URL,
  nowUtcSql,
  hasNotifiedOrder,
  markNotifiedOrder,
  normalizeUtmifyProducts,
} from "../_utils/utmify.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-token");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const utmifyApiKey =
    process.env.UTMIFY_API_KEY ||
    process.env.VITE_UTMIFY_API_KEY ||
    req.headers["x-api-token"];

  if (!utmifyApiKey) {
    console.warn("[UTMify] Aviso: UTMIFY_API_KEY não configurada no ambiente da Vercel.");
    return res.status(200).json({
      success: false,
      warning: "UTMIFY_API_KEY não configurada no ambiente. Configure no painel da Vercel em Environment Variables.",
    });
  }

  try {
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }

    const {
      orderId,
      status = "waiting_payment", // "waiting_payment" | "paid" | "refused" | "refunded"
      customer = {},
      products = [],
      trackingParameters = {},
      totalPriceInCents,
      createdAt,
      approvedDate,
      platform = "Checkout Proprio",
      isTest = false,
    } = body || {};

    const resolvedOrderId = String(orderId || `ord_${Date.now()}`);

    if (!isTest && hasNotifiedOrder(resolvedOrderId, status)) {
      return res.status(200).json({
        success: true,
        utmifyStatus: 200,
        deduplicated: true,
        data: { OK: true, result: "SUCCESS", deduplicated: true },
      });
    }

    const normalizedProducts = normalizeUtmifyProducts(
      products,
      resolvedOrderId,
      "1 PO",
      totalPriceInCents
    );

    const sumProductsCents = normalizedProducts.reduce(
      (acc, p) => acc + (Math.round(Number(p.priceInCents)) || 0),
      0
    );

    const amountCentavos =
      Math.round(Number(totalPriceInCents) || 0) ||
      sumProductsCents ||
      0;

    const utmifyPayload = {
      orderId: resolvedOrderId,
      platform: platform || "Checkout Proprio",
      paymentMethod: "pix",
      status: status,
      createdAt: createdAt || nowUtcSql(),
      approvedDate: status === "paid" ? (approvedDate || nowUtcSql()) : null,
      refundedAt: status === "refunded" ? nowUtcSql() : null,
      customer: {
        name: customer.name || "Cliente",
        email: customer.email || "cliente@email.com",
        phone: (customer.phone || "").replace(/\D/g, "") || null,
        document: (customer.document || "").replace(/\D/g, "") || null,
        country: "BR",
        ip: req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "177.100.50.25",
      },
      products: normalizedProducts,
      trackingParameters: {
        src: trackingParameters.src || null,
        sck: trackingParameters.sck || null,
        utm_source: trackingParameters.utm_source || null,
        utm_campaign: trackingParameters.utm_campaign || null,
        utm_medium: trackingParameters.utm_medium || null,
        utm_content: trackingParameters.utm_content || null,
        utm_term: trackingParameters.utm_term || null,
      },
      commission: {
        totalPriceInCents: amountCentavos,
        gatewayFeeInCents: 0,
        userCommissionInCents: amountCentavos,
        currency: "BRL",
      },
      isTest: Boolean(isTest),
    };

    console.log(`[UTMify] Enviando pedido ${utmifyPayload.orderId} com status=${status}...`);

    const utmifyRes = await fetch(UTMIFY_ORDERS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-token": utmifyApiKey,
      },
      body: JSON.stringify(utmifyPayload),
    });

    const resText = await utmifyRes.text();
    let resJson = null;
    try {
      resJson = JSON.parse(resText);
    } catch (_) {
      resJson = { raw: resText };
    }

    if (utmifyRes.ok && !isTest) {
      markNotifiedOrder(resolvedOrderId, status);
    }

    console.log(`[UTMify] Resposta (${utmifyRes.status}):`, resText);

    return res.status(utmifyRes.status).json({
      success: utmifyRes.ok,
      utmifyStatus: utmifyRes.status,
      data: resJson,
    });
  } catch (error) {
    console.error("[UTMify] Erro ao enviar pedido:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Erro ao comunicar com UTMify",
    });
  }
}
