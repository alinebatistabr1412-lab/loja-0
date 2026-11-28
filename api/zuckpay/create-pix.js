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
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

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

    const trackingParameters = bodyObj?.trackingParameters || {};

    const rawDoc = (bodyObj?.customer?.document?.number || bodyObj?.customer?.document || bodyObj?.cpf || "").replace(/\D/g, "");
    const cleanDoc = rawDoc.length === 11 && rawDoc !== "00000000000" ? rawDoc : "52998224725";
    const cleanPhone = (bodyObj?.customer?.phone || bodyObj?.telefone || "").replace(/\D/g, "") || "11987654321";
    const customerName = (bodyObj?.customer?.name || bodyObj?.nome || "").trim() || "Cliente";
    const customerEmail = (bodyObj?.customer?.email || bodyObj?.email || "").trim() || "cliente@email.com";

    // Valor float em reais (ex: 39.90 ou 14.90)
    let valorFloat = Number(bodyObj?.valor ?? bodyObj?.amount);
    if (!valorFloat || isNaN(valorFloat) || valorFloat <= 0) {
      if (bodyObj?.amountCents) {
        valorFloat = bodyObj.amountCents / 100;
      } else {
        valorFloat = 39.90;
      }
    }
    // Mínimo de R$ 5,00 da ZuckPay
    if (valorFloat < 5.00) {
      valorFloat = 5.00;
    }
    const valorFormatted = parseFloat(valorFloat.toFixed(2));

    const payload = {
      valor: valorFormatted,
      nome: customerName,
      cpf: cleanDoc,
      email: customerEmail,
      telefone: cleanPhone,
      descricao: bodyObj?.description || bodyObj?.descricao || bodyObj?.items?.[0]?.title || "1 INFO SAIA",
    };

    if (bodyObj?.product_id) {
      payload.product_id = bodyObj.product_id;
    }

    if (bodyObj?.products || bodyObj?.items) {
      payload.products = bodyObj.products || bodyObj.items;
      payload.items = bodyObj.items || bodyObj.products;
      payload.cart = bodyObj.products || bodyObj.items;
    }

    if (bodyObj?.order_bumps || bodyObj?.orderBumps) {
      payload.order_bumps = bodyObj.order_bumps || bodyObj.orderBumps;
    }

    if (bodyObj?.order_bump_ids || bodyObj?.orderBumpIds) {
      payload.order_bump_ids = bodyObj.order_bump_ids || bodyObj.orderBumpIds;
    }

    if (bodyObj?.external_id_client) {
      payload.external_id_client = bodyObj.external_id_client;
    }

    // Parâmetros UTM para ZuckPay
    if (trackingParameters.utm_source) payload.utm_source = trackingParameters.utm_source;
    if (trackingParameters.utm_medium) payload.utm_medium = trackingParameters.utm_medium;
    if (trackingParameters.utm_campaign) payload.utm_campaign = trackingParameters.utm_campaign;
    if (trackingParameters.utm_content) payload.utm_content = trackingParameters.utm_content;
    if (trackingParameters.utm_term) payload.utm_term = trackingParameters.utm_term;

    const basicAuth = Buffer.from(`${ZUCKPAY_CLIENT_ID}:${ZUCKPAY_CLIENT_SECRET}`).toString("base64");
    const url = `${ZUCKPAY_BASE_URL}/v3/pix/qrcode`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    // Se o Pix foi criado com sucesso, notifica a UTMify (waiting_payment)
    const transactionId = data?.transactionId || data?.id;
    if (transactionId && (data?.qrcode || data?.pix_code)) {
      const clientIp =
        req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        "177.100.50.25";

      const amountInCents = Math.round(valorFormatted * 100);

      const sourceList = Array.isArray(bodyObj?.products) && bodyObj.products.length > 0
        ? bodyObj.products
        : (Array.isArray(bodyObj?.items) ? bodyObj.items : []);

      const utmifyProducts = sourceList.length > 0
        ? sourceList.map((it, idx) => ({
            id: String(it.id || it.product_id || (idx === 0 ? (bodyObj.product_id || "1-info-saia") : `bump-${idx}`)),
            name: it.title || it.name || "Produto",
            planId: null,
            planName: null,
            quantity: Number(it.quantity) || 1,
            priceInCents: Math.round(Number(it.price || it.unitPrice || it.unit_price || 0) * (Number(it.quantity) || 1)),
          }))
        : [
            {
              id: String(bodyObj?.product_id || "1-info-saia"),
              name: payload.descricao,
              planId: null,
              planName: null,
              quantity: 1,
              priceInCents: amountInCents,
            },
          ];

      try {
        await sendUtmifyOrder({
          orderId: String(transactionId),
          status: "waiting_payment",
          customer: {
            name: customerName,
            email: customerEmail,
            phone: cleanPhone,
            document: cleanDoc,
          },
          amountCents: amountInCents,
          productName: payload.descricao,
          productId: String(bodyObj?.product_id || transactionId),
          products: utmifyProducts,
          trackingParameters: trackingParameters,
          ip: clientIp,
        });
      } catch (utmErr) {
        console.error("[UTMify] Falha no disparo (waiting_payment ZuckPay):", utmErr);
      }

      return res.status(200).json({
        success: true,
        transactionId: String(transactionId),
        pixCode: data.pix_code || data.qrcode,
        qrCodeImage: data.qrcode_image,
        status: data.status || "PENDING",
        amount: valorFormatted,
        checkoutUrl: data.checkout_url,
        raw: data,
      });
    }

    return res.status(response.status).json({
      success: false,
      error: data?.message || "Erro ao gerar PIX pela ZuckPay",
      raw: data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
}
