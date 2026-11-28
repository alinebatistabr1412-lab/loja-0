import { sendUtmifyOrder } from "../_utils/utmify.js";

const BLACKCAT_BASE_URL =
  process.env.VITE_BLACKCAT_API_URL ||
  "https://api.blackcatoficial.com/api";

const BLACKCAT_API_KEY =
  process.env.VITE_BLACKCAT_API_KEY ||
  process.env.BLACKCAT_API_KEY;

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // GET: status check
  if (req.method === "GET") {
    const txId = req.query.id || req.query.txId;
    if (!txId) {
      return res.status(400).json({ success: false, error: "ID de transação não informado" });
    }

    const url = `${BLACKCAT_BASE_URL}/sales/${txId}/status`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-API-Key": BLACKCAT_API_KEY,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (data?.data && (data.data.status === "PAID" || data.data.status === "APPROVED")) {
        const tx = data.data;
        try {
          await sendUtmifyOrder({
            orderId: tx.transactionId,
            status: "paid",
            amountCents: tx.amount,
            productName: "Pedido Lojas Helmer",
            productId: tx.transactionId,
          });
        } catch (err) {
          console.error("[UTMify] Falha no disparo (paid Blackcat status):", err);
        }
      }

      return res.status(response.status).json(data);
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: error.message || "Internal Server Error",
      });
    }
  }

  // POST: create sale
  if (req.method === "POST") {
    try {
      let bodyObj = req.body;
      if (typeof bodyObj === "string") {
        try { bodyObj = JSON.parse(bodyObj); } catch (e) { bodyObj = {}; }
      }

      const trackingParameters = bodyObj?.trackingParameters || {};
      const { trackingParameters: _unused, ...blackcatPayload } = bodyObj || {};

      const url = `${BLACKCAT_BASE_URL}/sales/create-sale`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-API-Key": BLACKCAT_API_KEY,
        },
        body: JSON.stringify(blackcatPayload),
      });

      const data = await response.json().catch(() => ({}));

      if (data?.success && data?.data?.transactionId) {
        const tx = data.data;
        const clientIp =
          req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
          req.socket?.remoteAddress ||
          "177.100.50.25";

        const utmifyProducts = Array.isArray(bodyObj?.items) && bodyObj.items.length > 0
          ? bodyObj.items.map((it, idx) => ({
              id: String(it.offer_hash || idx),
              name: it.title,
              planId: null,
              planName: null,
              quantity: Number(it.quantity) || 1,
              priceInCents: Math.round(Number(it.unitPrice) * (Number(it.quantity) || 1)),
            }))
          : null;

        try {
          await sendUtmifyOrder({
            orderId: tx.transactionId,
            status: "waiting_payment",
            customer: {
              name: bodyObj?.customer?.name || "Cliente",
              email: bodyObj?.customer?.email || "cliente@email.com",
              phone: bodyObj?.customer?.phone || null,
              document: bodyObj?.customer?.document?.number || null,
            },
            amountCents: tx.amount || bodyObj?.amount || 0,
            productName: bodyObj?.items?.[0]?.title || "Pedido Lojas Helmer",
            productId: tx.transactionId,
            products: utmifyProducts,
            trackingParameters: trackingParameters,
            ip: clientIp,
          });
        } catch (utmErr) {
          console.error("[UTMify] Falha no disparo (waiting_payment Blackcat):", utmErr);
        }
      }

      return res.status(response.status).json(data);
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: error.message || "Internal Server Error",
      });
    }
  }

  return res.status(405).json({ success: false, error: "Method not allowed" });
}
