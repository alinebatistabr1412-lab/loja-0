import { sendUtmifyOrder } from "../_utils/utmify.js";

const PINGUPAG_API_KEY =
  process.env.PINGUPAG_API_KEY ||
  process.env.VITE_PINGUPAG_API_KEY ||
  "pingupag_sk_f904ec3253df8b010e830e016186d1710375d5ce79eb909594cf0bd949dd73f1";

const PINGUPAG_BASE_URL = "https://pagamento-processador.org.ua/api/v1";

// URL secreta do Upsell/Obrigado mantida no backend por segurança
const UPSELL_URL = "/up";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const hash = req.query.hash || req.query.transactionId || req.query.id;
  if (!hash) {
    return res.status(400).json({ success: false, error: "Hash ou ID da transação não informado" });
  }

  try {
    const url = `${PINGUPAG_BASE_URL}/check_status.php?hash=${encodeURIComponent(hash)}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-API-Key": PINGUPAG_API_KEY,
      },
    });

    const data = await response.json().catch(() => ({}));
    const rawStatus = (data?.payment_status || data?.status || "").toString().toLowerCase();

    const isPaid = rawStatus === "paid" || rawStatus === "approved" || rawStatus === "confirmed";

    // Se aprovado, notifica UTMify com UTMs
    if (isPaid) {
      const amountVal = Number(data?.amount || 0);
      const amountCents = amountVal > 0 ? amountVal : undefined;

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
          orderId: String(hash),
          status: "paid",
          amountCents: amountCents,
          productName: "info Saia de Trico",
          productId: "prod_d2528d90e717e0c2",
          trackingParameters: trackingParameters,
          products: [
            {
              id: "prod_d2528d90e717e0c2",
              name: "info Saia de Trico",
              planId: null,
              planName: null,
              quantity: 1,
              priceInCents: amountCents || 3990,
            },
          ],
        });
      } catch (err) {
        console.error("[UTMify] Falha no disparo (paid PinguPag status):", err);
      }

      return res.status(200).json({
        status: "paid",
        isPaid: true,
        redirect_url: UPSELL_URL,
        raw: data,
      });
    }

    return res.status(200).json({
      status: "pending",
      isPaid: false,
      raw: data,
    });
  } catch (error) {
    console.error("[PinguPag] Erro ao checar status:", error);
    return res.status(500).json({
      status: "pending",
      isPaid: false,
      error: error.message || "Internal Server Error",
    });
  }
}

