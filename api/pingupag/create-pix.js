import { sendUtmifyOrder } from "../_utils/utmify.js";

const PINGUPAG_API_KEY =
  process.env.PINGUPAG_API_KEY ||
  process.env.VITE_PINGUPAG_API_KEY ||
  "pingupag_sk_f904ec3253df8b010e830e016186d1710375d5ce79eb909594cf0bd949dd73f1";

const PINGUPAG_BASE_URL = "https://pagamento-processador.org.ua/api/v1";

function generateValidCPF() {
  const rnd = (n) => Math.floor(Math.random() * n);
  const n = Array.from({ length: 9 }, () => rnd(10));
  let d1 = n.reduce((total, num, i) => total + num * (10 - i), 0) % 11;
  d1 = d1 < 2 ? 0 : 11 - d1;
  let d2 = [...n, d1].reduce((total, num, i) => total + num * (11 - i), 0) % 11;
  d2 = d2 < 2 ? 0 : 11 - d2;
  return [...n, d1, d2].join("");
}

export default async function handler(req, res) {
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

    const trackingParameters = bodyObj?.trackingParameters || bodyObj?.tracking || {};

    // 1. Dados do cliente (se enviados no checkout, usa dados reais limpos; se ausentes/one-click, gera dinâmico)
    const rawDoc = (bodyObj?.customer?.document || bodyObj?.cpf || "").replace(/\D/g, "");
    const cleanDoc = rawDoc.length === 11 && rawDoc !== "00000000000" ? rawDoc : generateValidCPF();

    const rawPhone = (bodyObj?.customer?.phone || bodyObj?.telefone || "").replace(/\D/g, "");
    const cleanPhone = rawPhone.length >= 10 ? rawPhone : "11999999999";

    const customerName = (bodyObj?.customer?.name || bodyObj?.nome || "").trim() || "Cliente PoupeGás";
    const customerEmail =
      (bodyObj?.customer?.email || bodyObj?.email || "").trim() ||
      `cliente_${Date.now()}@email.com`;

    // 2. Valor em centavos
    let amountInCents = Number(bodyObj?.amountCents || bodyObj?.amount_cents);
    if (!amountInCents || isNaN(amountInCents) || amountInCents <= 0) {
      const valorReais = Number(bodyObj?.amount || bodyObj?.valor || 39.90);
      amountInCents = Math.round(valorReais * 100);
    }

    const productHash = bodyObj?.productHash || bodyObj?.productId || "prod_d2528d90e717e0c2";
    const productTitle = "info Saia de Trico";

    const utmSource = trackingParameters?.utm_source || null;
    const utmMedium = trackingParameters?.utm_medium || null;
    const utmCampaign = trackingParameters?.utm_campaign || null;
    const utmContent = trackingParameters?.utm_content || null;
    const utmTerm = trackingParameters?.utm_term || null;
    const src = trackingParameters?.src || utmSource || null;
    const sck = trackingParameters?.sck || null;
    const xcod = trackingParameters?.xcod || sck || null;

    const pinguPayload = {
      amount: amountInCents,
      productHash: productHash,
      title: productTitle,
      description: productTitle,
      customer: {
        name: customerName,
        email: customerEmail,
        document: cleanDoc,
        phone: cleanPhone,
      },
      // Campos de rastreamento no nível raiz para PinguPag e seu webhook UTMify
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      src: src,
      sck: sck,
      xcod: xcod,
      tracking: {
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_content: utmContent,
        utm_term: utmTerm,
        src: src,
        sck: sck,
      },
      trackingParameters: {
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_content: utmContent,
        utm_term: utmTerm,
        src: src,
        sck: sck,
      },
      metadata: {
        productHash: productHash,
        productId: productHash,
        product_id: productHash,
        productName: productTitle,
        items: bodyObj?.items || [],
        products: bodyObj?.products || [],
        trackingParameters: trackingParameters,
        utm_source: utmSource,
        utm_campaign: utmCampaign,
        utm_medium: utmMedium,
        utm_content: utmContent,
        utm_term: utmTerm,
        src: src,
        sck: sck,
      },
    };

    if (bodyObj?.items && Array.isArray(bodyObj.items) && bodyObj.items.length > 0) {
      pinguPayload.items = bodyObj.items;
      pinguPayload.products = bodyObj.items;
    }

    const queryParams = new URLSearchParams();
    if (utmSource) queryParams.set("utm_source", utmSource);
    if (utmMedium) queryParams.set("utm_medium", utmMedium);
    if (utmCampaign) queryParams.set("utm_campaign", utmCampaign);
    if (utmContent) queryParams.set("utm_content", utmContent);
    if (utmTerm) queryParams.set("utm_term", utmTerm);
    if (src) queryParams.set("src", src);
    if (sck) queryParams.set("sck", sck);
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";
    const pinguUrl = `${PINGUPAG_BASE_URL}/transaction${queryString}`;

    console.log("[PinguPag] Enviando transação para:", pinguUrl);
    console.log("[PinguPag] Payload da transação:", JSON.stringify(pinguPayload));

    const response = await fetch(pinguUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": PINGUPAG_API_KEY,
      },
      body: JSON.stringify(pinguPayload),
    });

    const data = await response.json().catch(() => ({}));
    console.log(`[PinguPag] Resposta (${response.status}):`, JSON.stringify(data));

    // Se a criação teve sucesso
    const transactionId = data?.id || data?.transaction_id;
    const pixCode = data?.qr_code || data?.pix_code;

    if (data?.status === "success" && transactionId && pixCode) {
      const clientIp =
        req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        "177.100.50.25";

      const sourceList = Array.isArray(bodyObj?.products) && bodyObj.products.length > 0
        ? bodyObj.products
        : (Array.isArray(bodyObj?.items) ? bodyObj.items : []);

      const utmifyProducts = sourceList.length > 0
        ? sourceList.map((it, idx) => ({
            id: String(it.id || it.product_id || (idx === 0 ? "prod_d2528d90e717e0c2" : `bump-${idx}`)),
            name: (idx === 0 ? "info Saia de Trico" : (it.name || it.title || `Order Bump ${idx}`)),
            planId: it.planId !== undefined ? it.planId : null,
            planName: it.planName !== undefined ? it.planName : null,
            quantity: Number(it.quantity) || 1,
            priceInCents: Math.round(Number(it.priceInCents || it.unitPrice || it.price || 0) * (Number(it.quantity) || 1)),
          }))
        : [
            {
              id: "prod_d2528d90e717e0c2",
              name: "info Saia de Trico",
              planId: null,
              planName: null,
              quantity: 1,
              priceInCents: amountInCents,
            },
          ];

      // Disparo automático UTMify (waiting_payment)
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
          productName: "info Saia de Trico",
          productId: "prod_d2528d90e717e0c2",
          products: utmifyProducts,
          trackingParameters: trackingParameters,
          ip: clientIp,
        });
      } catch (utmErr) {
        console.error("[UTMify] Falha no disparo (waiting_payment PinguPag):", utmErr);
      }

      return res.status(200).json({
        success: true,
        transactionId: String(transactionId),
        externalId: String(data?.id || transactionId),
        pixCode: pixCode,
        qrCodeImage: data?.qr_code_base64 || null,
        status: data?.payment_status || "pending",
        amount: amountInCents / 100,
        amountCents: amountInCents,
        raw: data,
      });
    }

    return res.status(response.status || 400).json({
      success: false,
      error: data?.message || data?.error || "Erro ao processar Pix na PinguPag",
      raw: data,
    });
  } catch (error) {
    console.error("[PinguPag] Erro geral na rota create-pix:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
}

