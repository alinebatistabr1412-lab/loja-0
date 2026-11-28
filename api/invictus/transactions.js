import { sendUtmifyOrder } from "../_utils/utmify.js";

export default async function handler(req, res) {
  // CORS headers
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

  const url = "https://api.invictuspayv2.com.br/api/v1/transactions";

  try {
    let rawBody = req.body;
    let bodyObj = null;

    if (typeof rawBody === "object" && rawBody !== null) {
      bodyObj = rawBody;
    } else if (typeof rawBody === "string" && rawBody.trim()) {
      try {
        bodyObj = JSON.parse(rawBody);
      } catch (_) {
        bodyObj = null;
      }
    } else if (!rawBody && (req.method === "POST" || req.method === "PUT")) {
      const streamed = await new Promise((resolve) => {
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
      if (streamed) {
        try {
          bodyObj = JSON.parse(streamed);
        } catch (_) {
          bodyObj = streamed;
        }
      }
    }

    // Separate internal description while preserving tracking for InvictusPay and UTMify
    let trackingParameters = null;
    let description = null;
    let invictusBody = bodyObj;

    const OFFER_TO_PRODUCT_ID = {
      off_01m5kxh7zxvff29296d66aa04p: "prd_01m5kxh7zjrdys9xqf6z86xmvt",
      off_01m6224ayazyezhj4c4674d7jj: "prd_01m6224ay057rnp7zdkganap9g",
      off_01m6224b53p03eb6ddkr2x3k86: "prd_01m6224ay057rnp7zdkganap9g",
      off_01m5kxjrjvqcc39fz55aenjtwm: "prd_01m6224ay057rnp7zdkganap9g",
      off_01m6227sjvnjzypz37v9adrfs2: "prd_01m6227sjjff8z38vez8h875zc",
      off_01m6227ss8s98f5zpq225d36t1: "prd_01m6227sjjff8z38vez8h875zc",
      off_01m5kxk77s6g4kwz544vr3vgh8: "prd_01m6227sjjff8z38vez8h875zc",
      off_01m3yxppvnqn295mn7vrae3y26: "prd_01m3yxppvdk9a4cfsr5w0dd36j",
      off_01m3yxppz7ca522wcaefx6003g: "prd_01m3yxppvdk9a4cfsr5w0dd36j",
      off_01m6229vhk97gqz0gw6v7h5rwn: "prd_01m6229vhanggk1sgjt1pfg0n4",
      off_01m6229vr1x10j36a0db2b3trc: "prd_01m6229vhanggk1sgjt1pfg0n4",
      off_01m5kxm2e069s45ef00e4f9t7r: "prd_01m6229vhanggk1sgjt1pfg0n4",
    };

    if (bodyObj && typeof bodyObj === "object") {
      const { trackingParams, description: desc, tracking, metadata, ...cleanInvictus } = bodyObj;
      trackingParameters = bodyObj.tracking || trackingParams || null;
      description = desc || null;
      invictusBody = cleanInvictus;

      // Sanitização rigorosa do cliente
      if (invictusBody.customer && typeof invictusBody.customer === "object") {
        const cleanDoc = String(invictusBody.customer.document || "").replace(/\D/g, "");
        const cleanPhone = String(invictusBody.customer.phone || "").replace(/\D/g, "");
        const cleanName = String(invictusBody.customer.name || "").trim() || "Cliente PoupeGás";
        const cleanEmail = String(invictusBody.customer.email || "").trim() || "cliente@email.com";

        invictusBody.customer = {
          name: cleanName,
          email: cleanEmail,
          document: cleanDoc,
          phone: cleanPhone.length >= 10 ? cleanPhone : "11987654321",
        };
      }

      // Garantir formato rigoroso de cada item conforme documentação InvictusPay
      // (amount em centavos, quantity inteiro, description e offer_hash se cadastrada)
      const VALID_SELLER_OFFERS = [
        "off_01m5kxh7zxvff29296d66aa04p",
        "off_01m6224ayazyezhj4c4674d7jj",
        "off_01m6227sjvnjzypz37v9adrfs2",
        "off_01m6f751aegdj7njcaebvdh3jf",
      ];

      if (Array.isArray(invictusBody.items) && invictusBody.items.length > 0) {
        invictusBody.items = invictusBody.items.map((it, idx) => {
          const itemAmount = Math.round(Number(it.amount)) || 0;
          const itemQty = Number(it.quantity) || 1;
          const itemDesc = (it.description || it.title || (idx === 0 ? "Produto principal" : `Item adicional ${idx}`)).trim();

          const cleanItem = {
            description: itemDesc,
            quantity: itemQty,
            amount: itemAmount,
          };
          if (it.offer_hash && VALID_SELLER_OFFERS.includes(it.offer_hash)) {
            cleanItem.offer_hash = it.offer_hash;
          }
          return cleanItem;
        });

        // Garantir que amount raiz é SEMPRE matematicamente idêntico à soma dos itens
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

    // If transaction created successfully, notify UTMify (waiting_payment)
    if (data?.success && data?.data?.id) {
      const tx = data.data;
      const clientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || null;

      const utmifyProducts = Array.isArray(bodyObj?.items) && bodyObj.items.length > 0
        ? bodyObj.items.map((it, idx) => ({
            id: String(OFFER_TO_PRODUCT_ID[it.offer_hash] || it.offer_hash || idx),
            name: it.title || (idx === 0 ? (description || "1 PO") : `Order Bump ${idx}`),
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
          productName: description || "PoupeGás Economizador Residencial",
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
