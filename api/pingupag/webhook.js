import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    let bodyObj = req.body;
    if (typeof bodyObj === "string") {
      try {
        bodyObj = JSON.parse(bodyObj);
      } catch (e) {
        bodyObj = {};
      }
    }

    console.log("[PinguPag Webhook] Recebido:", JSON.stringify(bodyObj));

    const txId =
      bodyObj?.id ||
      bodyObj?.transaction_id ||
      bodyObj?.transactionId ||
      bodyObj?.external_id;

    const rawStatus = (
      bodyObj?.payment_status ||
      bodyObj?.status ||
      bodyObj?.event ||
      ""
    ).toString().toLowerCase();

    const isPaid =
      rawStatus === "paid" ||
      rawStatus === "approved" ||
      rawStatus === "confirmed" ||
      rawStatus === "success";

    if (txId && isPaid) {
      const amountVal = Number(bodyObj?.amount || bodyObj?.valor || 0);
      const amountCents = amountVal > 0 ? amountVal : undefined;

      const metadata = bodyObj?.metadata || {};
      const tracking = bodyObj?.tracking || bodyObj?.trackingParameters || {};

      const trackingParameters = {
        src:
          bodyObj?.src ||
          tracking?.src ||
          metadata?.src ||
          bodyObj?.utm_source ||
          null,
        sck: bodyObj?.sck || tracking?.sck || metadata?.sck || null,
        utm_source:
          bodyObj?.utm_source ||
          tracking?.utm_source ||
          metadata?.utm_source ||
          null,
        utm_campaign:
          bodyObj?.utm_campaign ||
          tracking?.utm_campaign ||
          metadata?.utm_campaign ||
          null,
        utm_medium:
          bodyObj?.utm_medium ||
          tracking?.utm_medium ||
          metadata?.utm_medium ||
          null,
        utm_content:
          bodyObj?.utm_content ||
          tracking?.utm_content ||
          metadata?.utm_content ||
          null,
        utm_term:
          bodyObj?.utm_term ||
          tracking?.utm_term ||
          metadata?.utm_term ||
          null,
      };

      try {
        await sendUtmifyOrder({
          orderId: String(txId),
          status: "paid",
          amountCents: amountCents,
          productName: "info Saia de Trico",
          productId: "prod_d2528d90e717e0c2",
          trackingParameters: trackingParameters,
          products: [
            {
              id: "prod_d2528d90e717e0c2",
              name: "info Saia de Trico",
              planId: null,
              planName: null,
              quantity: 1,
              priceInCents: amountCents || 3990,
            },
          ],
        });
        console.log(`[UTMify] Webhook PinguPag despachado com sucesso para ${txId}`);
      } catch (utmErr) {
        console.error("[UTMify] Falha no disparo via webhook PinguPag:", utmErr);
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("[PinguPag Webhook] Erro:", error);
    return res.status(500).json({ error: error.message });
  }
}

