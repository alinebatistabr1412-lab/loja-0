import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Api-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // 1. Try req.query.path
  let subPath = "";
  if (req.query && req.query.path) {
    subPath = Array.isArray(req.query.path) ? req.query.path.join("/") : String(req.query.path);
  }

  // 2. Fallback to extracting from req.url
  if (!subPath && req.url) {
    const cleanUrl = req.url.split("?")[0];
    subPath = cleanUrl.replace(/^\/?(api\/)?(invictus\/)?/, "");
  }

  // 3. Fallback default
  if (!subPath) {
    subPath = "transactions";
  }

  const url = `https://api.invictuspayv2.com.br/api/v1/${subPath}`;

  const apiKey =
    process.env.VITE_INVICTUS_API_KEY ||
    process.env.INVICTUS_API_KEY ||
    "sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON";

  try {
    let body = req.body;
    if (typeof body === "object") {
      body = JSON.stringify(body);
    } else if (!body && (req.method === "POST" || req.method === "PUT")) {
      body = await new Promise((resolve) => {
        let str = "";
        req.on("data", (c) => {
          str += c;
        });
        req.on("end", () => {
          resolve(str);
        });
        req.on("error", () => {
          resolve("");
        });
      });
    }

    const fetchOptions = {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Api-Key": apiKey,
      },
    };

    if (req.method !== "GET" && req.method !== "HEAD" && body) {
      fetchOptions.body = body;
    }

    const response = await fetch(url, fetchOptions);
    const data = await response.json().catch(() => ({}));

    // If checking a transaction and it is paid, notify UTMify
    if (data?.data && (data.data.status === "paid" || data.data.status === "approved")) {
      const tx = data.data;
      try {
        await sendUtmifyOrder({
          orderId: tx.id,
          status: "paid",
          customer: tx.customer,
          amountCents: tx.amount,
          productName: "PoupeGás Economizador Residencial",
          productId: tx.id,
        });
      } catch (err) {
        console.error("[UTMify] Falha no disparo (paid):", err);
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
