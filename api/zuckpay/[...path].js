import { sendUtmifyOrder } from "../_utils/utmify.js";

const ZUCKPAY_CLIENT_ID = process.env.VITE_ZUCKPAY_CLIENT_ID || process.env.ZUCKPAY_CLIENT_ID;
const ZUCKPAY_CLIENT_SECRET = process.env.VITE_ZUCKPAY_CLIENT_SECRET || process.env.ZUCKPAY_CLIENT_SECRET;
const ZUCKPAY_BASE_URL = "https://api.zuckpay.com/v1";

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
    const transactionId = req.query.transactionId || req.query.id;
    if (!transactionId) {
      return res.status(400).json({ success: false, error: "ID de transação não informado" });
    }
    return res.status(200).json({ status: "pending", isPaid: false });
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
    return res.status(200).json({ success: true, message: "ZuckPay processado" });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message || "Internal Server Error" });
  }
}
