import { sendUtmifyOrder } from "../_utils/utmify.js";

const ZUCKPAY_BASE_URL =
  process.env.VITE_ZUCKPAY_BASE_URL ||
  process.env.ZUCKPAY_BASE_URL ||
  "https://www.zuckpay.com.br/conta";

const ZUCKPAY_CLIENT_ID =
  process.env.VITE_ZUCKPAY_CLIENT_ID ||
  process.env.ZUCKPAY_CLIENT_ID ||
  "alinebatistabr1412_2897315866";

const ZUCKPAY_CLIENT_SECRET =
  process.env.VITE_ZUCKPAY_CLIENT_SECRET ||
  process.env.ZUCKPAY_CLIENT_SECRET ||
  "ee301f577cc2eb7ea1e2bf1c1fdba78bc41af329926e4907358218e5bec414b0";

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const txId = req.query.transactionId || req.query.id || req.query.txId;
  if (!txId) {
    return res.status(400).json({ success: false, error: "ID de transação não informado" });
  }

  const basicAuth = Buffer.from(`${ZUCKPAY_CLIENT_ID}:${ZUCKPAY_CLIENT_SECRET}`).toString("base64");
  const url = `${ZUCKPAY_BASE_URL}/v3/pix/status?transactionId=${encodeURIComponent(txId)}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
    });

    const data = await response.json().catch(() => ({}));
    const status = (data?.status || "").toString().toUpperCase();
    const isPaid = status === "PAID" || status === "APPROVED" || status === "CONFIRMED";

    // Se o pagamento foi confirmado, notifica a UTMify como paid
    if (isPaid) {
      const amountVal = Number(data?.amount || data?.valor || 0);
      const amountCents = Math.round(amountVal * 100);

      try {
        await sendUtmifyOrder({
          orderId: String(txId),
          status: "paid",
          amountCents: amountCents > 0 ? amountCents : undefined,
          productName: "Ebook Saia",
          productId: String(txId),
        });
      } catch (err) {
        console.error("[UTMify] Falha no disparo (paid ZuckPay status):", err);
      }
    }

    return res.status(response.status).json({
      success: true,
      transactionId: txId,
      status: status || "PENDING",
      isPaid,
      raw: data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
}
