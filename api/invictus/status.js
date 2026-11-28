import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Api-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const txId = req.query.id || req.query.txId;
  if (!txId) {
    return res.status(400).json({ success: false, error: "ID de transação não informado" });
  }

  const apiKey =
    process.env.VITE_INVICTUS_API_KEY ||
    process.env.INVICTUS_API_KEY ||
    "sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON";

  const url = `https://api.invictuspayv2.com.br/api/v1/transactions/${txId}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Api-Key": apiKey,
      },
    });

    const data = await response.json().catch(() => ({}));

    // If transaction is paid or approved, notify UTMify
    if (data?.data && (data.data.status === "paid" || data.data.status === "approved")) {
      const tx = data.data;
      const trackingParameters = {
        src: req.query.src || req.query.utm_source || null,
        sck: req.query.sck || null,
        utm_source: req.query.utm_source || null,
        utm_campaign: req.query.utm_campaign || null,
        utm_medium: req.query.utm_medium || null,
        utm_content: req.query.utm_content || null,
        utm_term: req.query.utm_term || null,
      };

      try {
        await sendUtmifyOrder({
          orderId: tx.id,
          status: "paid",
          customer: tx.customer,
          amountCents: tx.amount,
          productName: "1 PO",
          productId: tx.id,
          trackingParameters: trackingParameters,
        });
      } catch (err) {
        console.error("[UTMify] Falha no disparo (paid status.js):", err);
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
