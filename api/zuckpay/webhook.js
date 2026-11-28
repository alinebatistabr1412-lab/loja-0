import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-ZuckPay-Signature");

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

    const txId = bodyObj?.transactionId || bodyObj?.id || bodyObj?.external_id_client;
    const rawStatus = (bodyObj?.status || bodyObj?.event || "").toString().toUpperCase();
    const isPaid = rawStatus === "PAID" || rawStatus === "APPROVED" || rawStatus === "CONFIRMED";

    if (txId && isPaid) {
      const amountVal = Number(bodyObj?.amount || bodyObj?.valor || 0);
      const amountCents = Math.round(amountVal * 100);

      try {
        await sendUtmifyOrder({
          orderId: String(txId),
          status: "paid",
          amountCents: amountCents > 0 ? amountCents : undefined,
          productName: bodyObj?.descricao || "Ebook Saia",
          productId: String(txId),
        });
      } catch (utmErr) {
        console.error("[UTMify] Falha no disparo via webhook ZuckPay:", utmErr);
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
