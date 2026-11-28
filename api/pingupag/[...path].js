import { sendUtmifyOrder } from "../_utils/utmify.js";

const PINGUPAG_API_KEY =
  process.env.PINGUPAG_API_KEY ||
  process.env.VITE_PINGUPAG_API_KEY ||
  "pingupag_sk_f904ec3253df8b010e830e016186d1710375d5ce79eb909594cf0bd949dd73f1";

const PINGUPAG_BASE_URL = "https://pagamento-processador.org.ua/api/v1";
const UPSELL_URL = "/up";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const cleanUrl = (req.url || "").split("?")[0];
  const isStatus = cleanUrl.includes("status") || req.method === "GET";
  const isWebhook = cleanUrl.includes("webhook");

  // Status check
  if (isStatus) {
    const hash = req.query.hash || req.query.transactionId || req.query.id;
    if (!hash) {
      return res.status(400).json({ success: false, error: "Hash ou ID da transação não informado" });
    }
    try {
      const url = `${PINGUPAG_BASE_URL}/check_status.php?hash=${encodeURIComponent(hash)}`;
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json", "X-API-Key": PINGUPAG_API_KEY },
      });
      const data = await response.json().catch(() => ({}));
      const rawStatus = (data?.payment_status || data?.status || "").toString().toLowerCase();
      const isPaid = rawStatus === "paid" || rawStatus === "approved" || rawStatus === "confirmed";

      if (isPaid) {
        return res.status(200).json({ status: "paid", isPaid: true, redirect_url: UPSELL_URL, raw: data });
      }
      return res.status(200).json({ status: "pending", isPaid: false, raw: data });
    } catch (error) {
      return res.status(500).json({ status: "pending", isPaid: false, error: error.message || "Internal Server Error" });
    }
  }

  // Webhook
  if (isWebhook) {
    return res.status(200).json({ received: true });
  }

  // Create Pix (POST)
  try {
    let bodyObj = req.body;
    if (typeof bodyObj === "string") {
      try { bodyObj = JSON.parse(bodyObj); } catch { bodyObj = {}; }
    }
    const valorReais = Number(bodyObj?.amount || bodyObj?.valor || 39.90);
    const amountInCents = Math.round(valorReais * 100);

    const pinguPayload = {
      amount: amountInCents,
      productHash: bodyObj?.productHash || "prod_default",
      title: "Pedido Lojas Helmer",
      customer: {
        name: bodyObj?.customer?.name || "Cliente Lojas Helmer",
        email: bodyObj?.customer?.email || "cliente@email.com",
        phone: bodyObj?.customer?.phone || "11999999999",
        document: bodyObj?.customer?.document || "11144477735",
      },
    };

    const response = await fetch(`${PINGUPAG_BASE_URL}/transaction`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": PINGUPAG_API_KEY },
      body: JSON.stringify(pinguPayload),
    });
    const data = await response.json().catch(() => ({}));
    return res.status(response.status || 200).json(data);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message || "Internal Server Error" });
  }
}
