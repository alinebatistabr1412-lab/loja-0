import { sendUtmifyOrder } from "../_utils/utmify.js";

const BLACKCAT_BASE_URL =
  process.env.VITE_BLACKCAT_API_URL ||
  "https://api.blackcatoficial.com/api";

const BLACKCAT_API_KEY =
  process.env.VITE_BLACKCAT_API_KEY ||
  process.env.BLACKCAT_API_KEY;

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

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

    // Se o pagamento foi confirmado, notifica a UTMify como paid
    if (data?.data && (data.data.status === "PAID" || data.data.status === "APPROVED")) {
      const tx = data.data;
      try {
        await sendUtmifyOrder({
          orderId: tx.transactionId,
          status: "paid",
          amountCents: tx.amount,
          productName: "Ebook Saia",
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
