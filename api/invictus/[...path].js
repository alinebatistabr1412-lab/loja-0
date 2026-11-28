import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Api-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const apiKey =
    process.env.VITE_INVICTUS_API_KEY ||
    process.env.INVICTUS_API_KEY ||
    "sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON";

  // Check if this is a status request (GET)
  if (req.method === "GET") {
    let subPath = "";
    if (req.query && req.query.path) {
      subPath = Array.isArray(req.query.path) ? req.query.path.join("/") : String(req.query.path);
    }
    const cleanUrl = (req.url || "").split("?")[0];
    const pathSegments = cleanUrl.split("/").filter(Boolean);
    const lastSegment = pathSegments[pathSegments.length - 1] || "";

    const txId = req.query.id || req.query.txId || (lastSegment !== "status" && lastSegment !== "transactions" ? lastSegment : null);
    if (!txId) {
      return res.status(400).json({ success: false, error: "ID de transação não informado" });
    }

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
            productName: "Pedido Lojas Helmer",
            productId: tx.id,
            trackingParameters: trackingParameters,
          });
        } catch (err) {
          console.error("[UTMify] Falha no disparo (paid status):", err);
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

  // POST request: create transaction
  const url = "https://api.invictuspayv2.com.br/api/v1/transactions";

  try {
    let rawBody = req.body;
    let bodyObj = null;

    if (typeof rawBody === "object" && rawBody !== null) {
      bodyObj = rawBody;
    } else if (typeof rawBody === "string" && rawBody.trim()) {
      try { bodyObj = JSON.parse(rawBody); } catch (_) { bodyObj = null; }
    } else if (!rawBody && (req.method === "POST" || req.method === "PUT")) {
      const streamed = await new Promise((resolve) => {
        let str = "";
        req.on("data", (c) => { str += c; });
        req.on("end", () => { resolve(str); });
        req.on("error", () => { resolve(""); });
      });
      if (streamed) {
        try { bodyObj = JSON.parse(streamed); } catch (_) { bodyObj = streamed; }
      }
    }

    let trackingParameters = null;
    let description = null;
    let invictusBody = bodyObj;

    if (bodyObj && typeof bodyObj === "object") {
      const { trackingParams, description: desc, tracking, metadata, ...cleanInvictus } = bodyObj;
      trackingParameters = bodyObj.tracking || trackingParams || null;
      description = desc || null;
      invictusBody = cleanInvictus;

      if (invictusBody.customer && typeof invictusBody.customer === "object") {
        const cleanDoc = String(invictusBody.customer.document || "").replace(/\D/g, "");
        const cleanPhone = String(invictusBody.customer.phone || "").replace(/\D/g, "");
        const cleanName = String(invictusBody.customer.name || "").trim() || "Cliente Lojas Helmer";
        const cleanEmail = String(invictusBody.customer.email || "").trim() || "cliente@email.com";

        invictusBody.customer = {
          name: cleanName,
          email: cleanEmail,
          document: cleanDoc,
          phone: cleanPhone.length >= 10 ? cleanPhone : "11987654321",
        };
      }

      if (Array.isArray(invictusBody.items) && invictusBody.items.length > 0) {
        invictusBody.items = invictusBody.items.map((it, idx) => {
          const itemAmount = Math.round(Number(it.amount)) || 0;
          const itemQty = Number(it.quantity) || 1;
          const itemDesc = (it.description || it.title || (idx === 0 ? "Pedido Lojas Helmer" : `Item adicional ${idx}`)).trim();

          const cleanItem = {
            description: itemDesc,
            quantity: itemQty,
            amount: itemAmount,
          };
          if (it.offer_hash) {
            cleanItem.offer_hash = it.offer_hash;
          }
          return cleanItem;
        });

        const sumItems = invictusBody.items.reduce((acc, it) => acc + it.amount, 0);
        if (sumItems > 0) {
          invictusBody.amount = sumItems;
        }
      }

      invictusBody.paymentMethod = "pix";
      invictusBody.pix = { expirationInSeconds: 1800 };
    }

    const fetchOptions = {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Api-Key": apiKey,
      },
    };

    if (req.method !== "GET" && req.method !== "HEAD" && invictusBody) {
      fetchOptions.body = typeof invictusBody === "object" ? JSON.stringify(invictusBody) : invictusBody;
    }

    const response = await fetch(url, fetchOptions);
    const data = await response.json().catch(() => ({}));

    if (data?.success && data?.data?.id) {
      const tx = data.data;
      const clientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || null;

      const utmifyProducts = Array.isArray(bodyObj?.items) && bodyObj.items.length > 0
        ? bodyObj.items.map((it, idx) => ({
            id: String(it.offer_hash || idx),
            name: it.title || (idx === 0 ? (description || "Pedido Lojas Helmer") : `Order Bump ${idx}`),
            planId: null,
            planName: null,
            quantity: Number(it.quantity) || 1,
            priceInCents: Math.round(Number(it.amount) || 0),
          }))
        : null;

      try {
        await sendUtmifyOrder({
          orderId: tx.id,
          status: "waiting_payment",
          customer: bodyObj?.customer || tx.customer,
          amountCents: bodyObj?.amount || tx.amount,
          productName: description || "Pedido Lojas Helmer",
          productId: bodyObj?.items?.[0]?.offer_hash || tx.id,
          products: utmifyProducts,
          trackingParameters: trackingParameters || {},
          ip: clientIp,
        });
      } catch (err) {
        console.error("[UTMify] Falha no disparo (waiting_payment):", err);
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
