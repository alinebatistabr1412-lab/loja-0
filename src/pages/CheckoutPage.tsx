import { useState, useEffect } from "react";
import QRCode from "qrcode";
import { useCart } from "@/contexts/CartContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  createInvictusPix,
  checkInvictusPixStatus,
  notifyUtmifyPaidClient as notifyUtmifyPaidInvictus,
  INVICTUS_OFFERS,
} from "@/lib/invictus";
import { createZuckpayPix, checkZuckpayPixStatus, notifyUtmifyPaidClient as notifyUtmifyPaidZuckpay, ZUCKPAY_PRODUCTS } from "@/lib/zuckpay";
import { createPinguPix, checkPinguPixStatus, notifyUtmifyPaidPingu, PINGUPAG_PRODUCTS } from "@/lib/pingupag";
import { createBlackcatPix, checkBlackcatPixStatus, notifyUtmifyPaidClient as notifyUtmifyPaidBlackcat } from "@/lib/blackcat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmailInput } from "@/components/EmailInput";
import {
  Lock,
  Copy,
  Check,
  Loader2,
  QrCode,
  ChevronDown,
  ChevronUp,
  User,
  Truck,
  CreditCard,
  Pencil,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import {
  trackInitiateCheckout,
  trackContact,
  trackAddPaymentInfo,
  trackPurchase,
  UTMIFY_WEBHOOK_URL,
} from "@/lib/pixels";

type Step = 1 | 2 | 3 | 4;
type PaymentMethod = "pix" | "card";

interface CustomerInfo { name: string; email: string; phone: string; cpf: string; }
interface AddressInfo {
  cep: string; rua: string; bairro: string; cidade: string; estado: string;
  numero: string; complemento: string; destinatario: string;
}
interface CardInfo { numero: string; nome: string; validade: string; cvv: string; cpf: string; parcelas: string; }
interface PixData { pix_code: string; qrcode_image: string; transactionId: string; expiration: number; }

const formatCPF = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
};

export const isValidCPF = (cpf: string): boolean => {
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return false;

  // Rejeita sequências de dígitos repetidos (ex: 111.111.111-11, 000.000.000-00, etc)
  if (/^(\d)\1{10}$/.test(digits)) return false;

  // Validação do 1º dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits.charAt(i), 10) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(9), 10)) return false;

  // Validação do 2º dígito verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits.charAt(i), 10) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(10), 10)) return false;

  return true;
};

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};
const formatCEP = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};
const formatCardNumber = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
};
const formatValidade = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const useCountdown = (minutes: number) => {
  const [seconds, setSeconds] = useState(minutes * 60);
  useEffect(() => {
    const interval = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(interval);
  }, []);
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
};

const normalizeQrCodeImage = (value?: string) => {
  if (!value) return "";
  if (value.startsWith("data:image") || value.startsWith("http://") || value.startsWith("https://")) return value;
  return `data:image/png;base64,${value}`;
};

const SOCIAL_PROOFS = [
  {
    title: "Compra Segura",
    text: "Seu pagamento nas Lojas Helmer é protegido com segurança criptografada em todas as compras.",
    image: "https://assetsglobalbr.com/u/testimonies/ce4bb093.jpg",
  },
  {
    title: "Seguro Reembolso",
    text: "Receba sua compra ou nossa equipe devolverá todo seu dinheiro de volta na sua conta em poucos minutos.",
    image: "https://assetsglobalbr.com/u/testimonies/13507686.jpg",
  },
  {
    title: "Entrega Segura",
    text: "Foram mais de 1.000 produtos entregues para todo o Brasil em 2025, garantindo qualidade e satisfação!",
    image: "https://assetsglobalbr.com/u/testimonies/b9880edf.jpg",
  },
];

const SocialProofCarousel = () => {
  const [idx, setIdx] = useState(0);
  return (
    <div className="py-6">
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-hide -mx-4 px-4"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / (el.clientWidth * 0.85));
          setIdx(i);
        }}
      >
        {SOCIAL_PROOFS.map((p, i) => (
          <div key={i} className="snap-center shrink-0 w-[85%] bg-white rounded-lg p-4 border border-border">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <div className="text-yellow-500 text-sm leading-none mb-1">★★★★★</div>
                <p className="font-heading font-bold text-sm text-foreground">{p.title}</p>
              </div>
              <img src={p.image} alt={p.title} className="w-10 h-10 rounded-full object-cover border border-border" />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{p.text}</p>
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-1.5 mt-3">
        {SOCIAL_PROOFS.map((_, i) => (
          <span key={i} className={`w-2 h-2 rounded-full transition-all ${i === idx ? "bg-foreground" : "bg-muted-foreground/30"}`} />
        ))}
      </div>
    </div>
  );
};

const CheckoutFooter = () => (
  <div className="bg-background -mx-4 px-4 py-8 mt-4 border-t border-border">
    <div className="flex flex-col items-center gap-6 max-w-xl mx-auto">
      <div className="flex flex-col items-center gap-4">
        <div className="text-center">
          <p className="text-[10px] text-[#8E9196] font-bold uppercase tracking-wider mb-3">MÉTODOS DE PAGAMENTO</p>
          <div className="flex flex-wrap justify-center gap-2">
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/visa.svg" alt="Visa" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/mastercard.svg" alt="Mastercard" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/american-express.svg" alt="Amex" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/diners.svg" alt="Diners" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/discover.svg" alt="Discover" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/elo.svg" alt="Elo" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/hipercard.svg" alt="Hipercard" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <img src="https://raw.githubusercontent.com/aaronfagan/svg-credit-card-payment-icons/main/flat/hiper.svg" alt="Hiper" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
            <div className="h-8 w-12 flex items-center justify-center rounded-md bg-white border border-gray-200 p-1">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" className="h-5 w-5 fill-[#32BCAD]">
                <path d="M306.4 356.5C311.8 351.1 321.1 351.1 326.5 356.5L403.5 433.5C417.7 447.7 436.6 455.5 456.6 455.5L471.7 455.5L374.6 552.6C344.3 582.1 295.1 582.1 264.8 552.6L167.3 455.2C196.6 455.2 215.5 447.4 229.7 433.2L306.4 356.5zM326.5 282.9C320.1 288.4 311.9 288.5 306.4 282.9L229.7 206.2C215.5 191.1 196.6 184.2 176.6 184.2L167.3 184.2L264.7 86.8C295.1 56.5 344.3 56.5 374.6 86.8L471.8 183.9L456.6 183.9C436.6 183.9 417.7 191.7 403.5 205.9L326.5 282.9zM176.6 206.7C190.4 206.7 203.1 212.3 213.7 222.1L290.4 298.8C297.6 305.1 307 309.6 316.5 309.6C325.9 309.6 335.3 305.1 342.5 298.8L419.5 221.8C429.3 212.1 442.8 206.5 456.6 206.5L494.3 206.5L552.6 264.8C582.9 295.1 582.9 344.3 552.6 374.6L494.3 432.9L456.6 432.9C442.8 432.9 429.3 427.3 419.5 417.5L342.5 340.5C328.6 326.6 304.3 326.6 290.4 340.6L213.7 417.2C203.1 427 190.4 432.6 176.6 432.6L144.8 432.6L86.8 374.6C56.5 344.3 56.5 295.1 86.8 264.8L144.8 206.7L176.6 206.7z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[#8E9196] font-bold text-xs uppercase tracking-tight mt-2">
          <div className="bg-[#8E9196] p-1 rounded-full">
            <Lock size={12} className="text-white" />
          </div>
          PAGAMENTO 100% SEGURO
        </div>
      </div>
      
      <div className="flex flex-col items-center gap-1 text-[10px] sm:text-xs text-[#8E9196] font-medium uppercase tracking-wider text-center">
        <p>CNPJ: 54.148.971/0001-38</p>
        <p>Avenida Brigadeiro Faria Lima, 2369, São Paulo, SP</p>
        <p>LOJAS HELMER | Todos os direitos reservados</p>
      </div>
    </div>
  </div>
);

// =========================================================================
// ⚙️ GATEWAY ATIVO DE PAGAMENTO PIX
// Opções disponíveis: "pingupag" | "zuckpay" | "invictus" | "blackcat"
// =========================================================================
const ACTIVE_GATEWAY: "pingupag" | "zuckpay" | "invictus" | "blackcat" = "invictus";

function getCurrentTracking() {
  const getParam = (key: string) => {
    try {
      const utmParamsObj = (window as any).utmParams;
      const fromUtmParams = utmParamsObj && typeof utmParamsObj.get === "function" ? utmParamsObj.get(key) : null;
      const urlP = new URLSearchParams(window.location.search).get(key);
      if (fromUtmParams && (fromUtmParams.includes("jLj") || !urlP)) return fromUtmParams;
      if (urlP) return urlP;
      const local = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (local) return local;
      const match = document.cookie.match(new RegExp("(^|; )" + key + "=([^;]+)"));
      return match ? decodeURIComponent(match[2]) : null;
    } catch (_) {
      return null;
    }
  };

  let resolvedUtmSource = getParam("utm_source") || null;
  const resolvedUtmCampaign = getParam("utm_campaign") || null;
  const resolvedUtmMedium = getParam("utm_medium") || null;
  const resolvedUtmContent = getParam("utm_content") || null;
  const resolvedUtmTerm = getParam("utm_term") || null;
  let resolvedSck = getParam("sck") || getParam("xcod") || null;
  let resolvedSrc = getParam("src") || resolvedSck || null;

  try {
    const rawLead = localStorage.getItem("lead");
    if (rawLead) {
      const parsedLead = JSON.parse(rawLead);
      const activePixelId = (window as any).pixelId;
      if (parsedLead && parsedLead._id && (!activePixelId || !parsedLead.pixelId || parsedLead.pixelId === activePixelId)) {
        const leadId = String(parsedLead._id);
        const baseSource = resolvedUtmSource || "organic";
        if (!baseSource.includes("jLj")) {
          resolvedUtmSource = `${baseSource}jLj${leadId}`;
        }
        const sep = "hQwK21wXxR";
        const builtSck = [
          resolvedUtmSource || "",
          resolvedUtmCampaign || "",
          resolvedUtmMedium || "",
          resolvedUtmContent || "",
          resolvedUtmTerm || "",
        ].join(sep);
        if (!resolvedSck || !resolvedSck.includes("jLj")) {
          resolvedSck = builtSck;
        }
        if (!resolvedSrc || !resolvedSrc.includes("jLj")) {
          resolvedSrc = resolvedSck;
        }
      }
    }
  } catch (_) {}

  return {
    src: resolvedSrc,
    sck: resolvedSck,
    utm_source: resolvedUtmSource,
    utm_campaign: resolvedUtmCampaign,
    utm_medium: resolvedUtmMedium,
    utm_content: resolvedUtmContent,
    utm_term: resolvedUtmTerm,
  };
}

const CheckoutPage = () => {
  const { items, totalPrice, clearCart, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pixData, setPixData] = useState<PixData | null>(null);
  const [qrCodeSrc, setQrCodeSrc] = useState("");
  const [showQrCode, setShowQrCode] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepFound, setCepFound] = useState<boolean | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [shippingOption, setShippingOption] = useState<"sedex" | "correios">("correios");

  const countdown = useCountdown(15);

  const [card, setCard] = useState<CardInfo>({ numero: "", nome: "", validade: "", cvv: "", cpf: "", parcelas: "1" });
  const [info, setInfo] = useState<CustomerInfo>(() => {
    const saved = localStorage.getItem("checkout_info");
    return saved ? JSON.parse(saved) : { name: "", email: "", phone: "", cpf: "" };
  });
  const [address, setAddress] = useState<AddressInfo>(() => {
    const saved = localStorage.getItem("checkout_address");
    return saved ? JSON.parse(saved) : {
      cep: "", rua: "", bairro: "", cidade: "", estado: "", numero: "", complemento: "", destinatario: "",
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [purchaseTracked, setPurchaseTracked] = useState(false);
  const [cardError, setCardError] = useState(false);

  // Order Bumps state
  const [bumpWater, setBumpWater] = useState(false);
  const [bumpEnergy, setBumpEnergy] = useState(false);
  const [bumpEnergyQty, setBumpEnergyQty] = useState(1);

  const BUMP_WATER_PRICE = 16.90;
  const BUMP_ENERGY_PRICE = 14.90;

  useEffect(() => { localStorage.setItem("checkout_info", JSON.stringify(info)); }, [info]);
  useEffect(() => { localStorage.setItem("checkout_address", JSON.stringify(address)); }, [address]);

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const bumpsTotal =
    (bumpWater ? BUMP_WATER_PRICE : 0) +
    (bumpEnergy ? BUMP_ENERGY_PRICE * bumpEnergyQty : 0);
  const bumpsQuantity =
    (bumpWater ? 1 : 0) +
    (bumpEnergy ? bumpEnergyQty : 0);
  const combinedItemsTotal = totalPrice + bumpsTotal;
  const combinedTotalQuantity = totalQuantity + bumpsQuantity;

  const cartContentName = items.length > 1
    ? `${items[0].product.name} e mais ${items.length - 1} item(s)`
    : items[0]?.product.name + (items[0]?.variantLabel ? ` (${items[0].variantLabel})` : "");

  useEffect(() => {
    try {
      const search = window.location.search;
      const sp = new URLSearchParams(search);
      const trackKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src", "sck"];
      
      // Salva os que vieram na URL
      sp.forEach((val, key) => {
        if (val) {
          try { localStorage.setItem(key, val); } catch (_) {}
          try { sessionStorage.setItem(key, val); } catch (_) {}
        }
      });

      // Se a URL não tiver os parâmetros mas o storage tiver, restaura na URL da barra de endereços
      let updated = false;
      trackKeys.forEach((key) => {
        if (!sp.get(key)) {
          const stored = localStorage.getItem(key) || sessionStorage.getItem(key);
          if (stored) {
            sp.set(key, stored);
            updated = true;
          }
        }
      });

      if (updated) {
        const newUrl = `${window.location.pathname}?${sp.toString()}${window.location.hash}`;
        window.history.replaceState(null, "", newUrl);
      }
    } catch (_) {}

    if (items.length > 0) {
      trackInitiateCheckout({
        totalValue: totalPrice,
        numItems: totalQuantity,
        contentIds: items.map((i) => i.product.id),
        contentName: cartContentName,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shippingCost = shippingOption === "sedex" ? 9.64 : 0;
  const pixDiscount = combinedItemsTotal * 0.05;
  const baseTotal = step >= 2 ? combinedItemsTotal + shippingCost : combinedItemsTotal;
  const discountedTotal = combinedItemsTotal * 0.7;
  const cardErrorPixTotal = baseTotal * 0.7;
  const finalTotal = cardError
    ? cardErrorPixTotal
    : baseTotal - (paymentMethod === "pix" && step >= 3 ? pixDiscount : 0);
  const summaryTotal = finalTotal;

  useEffect(() => {
    const cepDigits = address.cep.replace(/\D/g, "");
    if (cepDigits.length === 8) {
      setCepLoading(true);
      setCepFound(null);
      fetch(`https://viacep.com.br/ws/${cepDigits}/json/`)
        .then((r) => r.json())
        .then((data) => {
          if (data.erro) setCepFound(false);
          else {
            setCepFound(true);
            setAddress((prev) => ({
              ...prev,
              rua: data.logradouro || "",
              bairro: data.bairro || "",
              cidade: data.localidade || "",
              estado: data.uf || "",
            }));
          }
        })
        .catch(() => setCepFound(false))
        .finally(() => setCepLoading(false));
    } else {
      setCepFound(null);
    }
  }, [address.cep]);

  useEffect(() => {
    let active = true;
    const buildQrCode = async () => {
      const fallbackImage = normalizeQrCodeImage(pixData?.qrcode_image);
      if (!pixData?.pix_code) { if (active) setQrCodeSrc(fallbackImage); return; }
      try {
        const generated = await QRCode.toDataURL(pixData.pix_code, { width: 256, margin: 1 });
        if (active) setQrCodeSrc(generated);
      } catch (error) {
        if (active) setQrCodeSrc(fallbackImage);
      }
    };
    buildQrCode();
    return () => { active = false; };
  }, [pixData]);

  useEffect(() => {
    if (!pixData?.transactionId || purchaseTracked) return;
    const pixValue = cardError ? cardErrorPixTotal : (paymentMethod === "card" ? discountedTotal : finalTotal);
    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const currentTracking = getCurrentTracking();
        const { isPaid } =
          ACTIVE_GATEWAY === "pingupag"
            ? await checkPinguPixStatus(pixData.transactionId, currentTracking)
            : ACTIVE_GATEWAY === "invictus"
            ? await checkInvictusPixStatus(pixData.transactionId)
            : ACTIVE_GATEWAY === "zuckpay"
            ? await checkZuckpayPixStatus(pixData.transactionId)
            : await checkBlackcatPixStatus(pixData.transactionId);

        if (cancelled) return;
        if (isPaid && !purchaseTracked) {
          const productNameForPixel = totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`;
          setPurchaseTracked(true);
          trackPurchase({
            orderId: pixData.transactionId,
            totalValue: pixValue,
            contentIds: items.map((i) => i.product.id),
            contentName: productNameForPixel,
            numItems: totalQuantity,
          });
          if (ACTIVE_GATEWAY === "pingupag") {
            notifyUtmifyPaidPingu(pixData.transactionId, pixValue, currentTracking, [
              {
                id: "prod_d2528d90e717e0c2",
                name: "info Saia de Trico",
                planId: null,
                planName: totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`,
                quantity: 1,
                priceInCents: Math.round(pixValue * 100),
              },
            ]);
          } else if (ACTIVE_GATEWAY === "invictus") {
            notifyUtmifyPaidInvictus(pixData.transactionId, pixValue);
          } else if (ACTIVE_GATEWAY === "zuckpay") {
            notifyUtmifyPaidZuckpay(pixData.transactionId, pixValue);
          } else {
            notifyUtmifyPaidBlackcat(pixData.transactionId, pixValue);
          }
          clearInterval(interval);

          // Salva a confirmação do pedido para autorizar a abertura da tela /up
          try {
            sessionStorage.setItem("checkout_completed", "true");
            sessionStorage.setItem("paid_upsell_data", JSON.stringify({
              amount: parseFloat(pixValue.toFixed(2)),
              transactionId: pixData.transactionId,
              customer: {
                name: (info.name || "").trim() || "Cliente",
                email: (info.email || "").trim() || "cliente@email.com",
                phone: (info.phone || "").replace(/\D/g, ""),
                document: (info.cpf || "").replace(/\D/g, ""),
              },
            }));
          } catch (e) {}

          // Redireciona para /up após confirmação de pagamento
          setTimeout(() => {
            navigate(`/up?orderId=${encodeURIComponent(pixData.transactionId)}&amount=${pixValue.toFixed(2)}`);
          }, 1200);
        }
      } catch (e) {
        console.error(`Erro polling PIX (${ACTIVE_GATEWAY}):`, e);
      }
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pixData?.transactionId, purchaseTracked]);

  const validateStep1 = (): boolean => {
    const e: Record<string, string> = {};
    if (!info.name.trim() || info.name.trim().split(/\s+/).length < 2) e.name = "Informe seu nome e sobrenome";
    if (!info.email.trim() || !/\S+@\S+\.\S+/.test(info.email)) e.email = "Digite um e-mail válido";
    const cpfDigits = info.cpf.replace(/\D/g, "");
    if (!cpfDigits) {
      e.cpf = "Informe seu CPF";
    } else if (cpfDigits.length !== 11 || !isValidCPF(cpfDigits)) {
      e.cpf = "CPF inválido. Verifique os dígitos.";
    }
    const phoneDigits = info.phone.replace(/\D/g, "");
    if (phoneDigits.length < 10 || phoneDigits.length > 11) e.phone = "Telefone inválido";
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  const validateStep2 = (): boolean => {
    const e: Record<string, string> = {};
    const cepDigits = address.cep.replace(/\D/g, "");
    if (cepDigits.length !== 8) e.cep = "CEP inválido";
    if (!address.rua.trim()) e.rua = "Endereço obrigatório";
    if (!address.numero.trim()) e.numero = "Número obrigatório";
    if (!address.bairro.trim()) e.bairro = "Bairro obrigatório";
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  const validateStep3 = (): boolean => {
    if (!validateStep1()) {
      setStep(1);
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      trackContact({ email: info.email, phone: info.phone });
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const saveOrder = async (extra: Partial<Record<string, unknown>> = {}) => {
    const payload = {
      customer_name: info.name.trim(),
      customer_email: info.email.trim(),
      customer_phone: info.phone.replace(/\D/g, ""),
      customer_cpf: info.cpf.replace(/\D/g, ""),
      total_amount: parseFloat(finalTotal.toFixed(2)),
      payment_method: paymentMethod,
      zip_code: address.cep.replace(/\D/g, ""),
      address_street: address.rua,
      address_number: address.numero,
      address_complement: address.complemento || "",
      address_neighborhood: address.bairro,
      address_city: address.cidade,
      address_state: address.estado,
      ...extra,
    };
    try {
      const { error } = await supabase.from("orders").insert(payload);
      if (error) {
        console.warn("Erro ao inserir na tabela orders, tentando fallback:", error);
        await supabase.functions.invoke("save-external-order", { body: payload });
      }
    } catch (e) {
      console.error("Erro ao salvar pedido:", e);
    }
  };

  const handleGeneratePix = async () => {
    if (!validateStep3()) return;
    setLoading(true);
    setShowQrCode(false);
    const pixValue = cardError ? cardErrorPixTotal : (paymentMethod === "card" ? discountedTotal : finalTotal);
    saveOrder({ total_amount: parseFloat(pixValue.toFixed(2)), status: "pix_generated" });

    const productName = "Ebook Saia";

    try {
      const tracking = getCurrentTracking();

      const safePixValue = parseFloat(pixValue.toFixed(2));
      const totalAmountCents = Math.round(safePixValue * 100);
      const waterCents = bumpWater ? 1690 : 0;
      const energyCents = bumpEnergy ? 1490 * bumpEnergyQty : 0;
      const mainProductCents = Math.max(100, totalAmountCents - waterCents - energyCents);

      const itemsList: Array<{ title: string; unitPrice: number; quantity: number; tangible: boolean }> = [
        {
          title: "Ebook Saia",
          unitPrice: mainProductCents,
          quantity: 1,
          tangible: false,
        },
      ];

      const utmifyProductsList: Array<{
        id: string;
        name: string;
        planId: string | null;
        planName: string | null;
        priceInCents: number;
        quantity: number;
      }> = [
        {
          id: "ebook-saia",
          name: "Ebook Saia",
          planId: null,
          planName: null,
          priceInCents: mainProductCents,
          quantity: 1,
        },
      ];

      if (bumpWater) {
        itemsList.push({
          title: "Bloqueador de Ar com Regulagem de Pressão Integrado (50% de Economia na conta de água)",
          unitPrice: 1690,
          quantity: 1,
          tangible: false,
        });
        utmifyProductsList.push({
          id: "bump-bloqueador-ar",
          name: "Bloqueador de Ar com Regulagem de Pressão Integrado (50% de Economia na conta de água)",
          planId: null,
          planName: null,
          priceInCents: 1690,
          quantity: 1,
        });
      }

      if (bumpEnergy) {
        itemsList.push({
          title: "Economizador de Energia para Tomadas (29% de Economia na Conta de Luz)",
          unitPrice: 1490,
          quantity: bumpEnergyQty,
          tangible: false,
        });
        utmifyProductsList.push({
          id: "bump-economizador-energia",
          name: "Economizador de Energia para Tomadas (29% de Economia na Conta de Luz)",
          planId: null,
          planName: null,
          priceInCents: 1490 * bumpEnergyQty,
          quantity: bumpEnergyQty,
        });
      }

      // Seleciona produto correspondente na ZuckPay
      let zuckProductId = ZUCKPAY_PRODUCTS.SAIA_1.id;
      let selectedProductName = "1 INFO SAIA";
      if (totalQuantity === 2) {
        zuckProductId = ZUCKPAY_PRODUCTS.SAIA_2.id;
        selectedProductName = "2 INFO SAIA";
      } else if (totalQuantity >= 3) {
        zuckProductId = ZUCKPAY_PRODUCTS.SAIA_3.id;
        selectedProductName = "3 INFO SAIA";
      }

      // Order bumps estruturados para ZuckPay (AGUA e AR com quantidade exata)
      const zuckOrderBumps: Array<{
        id: number;
        product_id: number;
        name: string;
        title: string;
        quantity: number;
        unit_price: number;
        price: number;
      }> = [];
      const zuckBumpIds: number[] = [];

      if (bumpWater) {
        zuckOrderBumps.push({
          id: Number(ZUCKPAY_PRODUCTS.AGUA.id),
          product_id: Number(ZUCKPAY_PRODUCTS.AGUA.id),
          name: ZUCKPAY_PRODUCTS.AGUA.name,
          title: ZUCKPAY_PRODUCTS.AGUA.name,
          quantity: 1,
          unit_price: 16.90,
          price: 16.90,
        });
        zuckBumpIds.push(Number(ZUCKPAY_PRODUCTS.AGUA.id));
      }

      if (bumpEnergy) {
        zuckOrderBumps.push({
          id: Number(ZUCKPAY_PRODUCTS.AR.id),
          product_id: Number(ZUCKPAY_PRODUCTS.AR.id),
          name: ZUCKPAY_PRODUCTS.AR.name,
          title: ZUCKPAY_PRODUCTS.AR.name,
          quantity: bumpEnergyQty,
          unit_price: 14.90,
          price: parseFloat((14.90 * bumpEnergyQty).toFixed(2)),
        });
        zuckBumpIds.push(Number(ZUCKPAY_PRODUCTS.AR.id));
      }

      const zuckProductsList = [
        {
          id: Number(zuckProductId),
          product_id: Number(zuckProductId),
          name: selectedProductName,
          title: selectedProductName,
          quantity: 1,
          unit_price: parseFloat((mainProductCents / 100).toFixed(2)),
          price: parseFloat((mainProductCents / 100).toFixed(2)),
        },
        ...zuckOrderBumps,
      ];

      let fullDescription = selectedProductName;
      if (bumpWater) fullDescription += ` + ${ZUCKPAY_PRODUCTS.AGUA.name}`;
      if (bumpEnergy) fullDescription += ` + ${ZUCKPAY_PRODUCTS.AR.name} (${bumpEnergyQty} un)`;

      // Itens estruturados para Invictus Pay
      // Cada item segue rigorosamente a especificação: description, quantity, amount e offer_hash (na oferta principal)
      const invictusMainOffer =
        totalQuantity === 1
          ? INVICTUS_OFFERS.P1
          : totalQuantity === 2
          ? INVICTUS_OFFERS.P2
          : INVICTUS_OFFERS.P3;

      const invictusItems: Array<{
        offer_hash?: string;
        quantity: number;
        amount: number;
        title?: string;
        description?: string;
      }> = [
        {
          offer_hash: invictusMainOffer,
          quantity: 1,
          amount: mainProductCents,
          title: totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`,
          description: totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`,
        },
      ];

      if (bumpWater) {
        invictusItems.push({
          quantity: 1,
          amount: waterCents,
          title: "Bloqueador de Ar com Regulagem de Pressão",
          description: "Bloqueador de Ar com Regulagem de Pressão",
        });
      }

      if (bumpEnergy) {
        invictusItems.push({
          quantity: bumpEnergyQty,
          amount: energyCents,
          title: "Economizador de Energia para Tomadas",
          description: "Economizador de Energia para Tomadas",
        });
      }

      // Atualiza lista da UTMify com IDs e nomes oficiais da PinguPag
      if (ACTIVE_GATEWAY === "pingupag") {
        utmifyProductsList.length = 0;
        utmifyProductsList.push({
          id: "prod_d2528d90e717e0c2",
          name: "info Saia de Trico",
          planId: null,
          planName: totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`,
          priceInCents: mainProductCents,
          quantity: 1,
        });
        if (bumpWater) {
          utmifyProductsList.push({
            id: "prd_01m3yxppvdk9a4cfsr5w0dd36j",
            name: "AGUA",
            planId: null,
            planName: null,
            priceInCents: waterCents,
            quantity: 1,
          });
        }
        if (bumpEnergy) {
          utmifyProductsList.push({
            id: "prd_01m6229vhanggk1sgjt1pfg0n4",
            name: "AR",
            planId: null,
            planName: null,
            priceInCents: energyCents,
            quantity: bumpEnergyQty,
          });
        }
      }

      // Atualiza lista da UTMify com IDs e nomes oficiais da Invictus Pay
      if (ACTIVE_GATEWAY === "invictus") {
        utmifyProductsList.length = 0;
        utmifyProductsList.push({
          id: String(totalQuantity === 1 ? "prd_01m5kxh7zjrdys9xqf6z86xmvt" : totalQuantity === 2 ? "prd_01m6224ay057rnp7zdkganap9g" : "prd_01m6227sjjff8z38vez8h875zc"),
          name: totalQuantity === 1 ? "1 PO" : `${totalQuantity} PO`,
          planId: null,
          planName: null,
          priceInCents: mainProductCents,
          quantity: 1,
        });
        if (bumpWater) {
          utmifyProductsList.push({
            id: "prd_01m3yxppvdk9a4cfsr5w0dd36j",
            name: "AGUA",
            planId: null,
            planName: null,
            priceInCents: waterCents,
            quantity: 1,
          });
        }
        if (bumpEnergy) {
          utmifyProductsList.push({
            id: "prd_01m6229vhanggk1sgjt1pfg0n4",
            name: "AR",
            planId: null,
            planName: null,
            priceInCents: energyCents,
            quantity: bumpEnergyQty,
          });
        }
      }

      // Atualiza lista da UTMify com IDs e nomes oficiais da ZuckPay
      if (ACTIVE_GATEWAY === "zuckpay") {
        utmifyProductsList.length = 0;
        utmifyProductsList.push({
          id: String(zuckProductId),
          name: selectedProductName,
          planId: null,
          planName: null,
          priceInCents: mainProductCents,
          quantity: 1,
        });
        if (bumpWater) {
          utmifyProductsList.push({
            id: String(ZUCKPAY_PRODUCTS.AGUA.id),
            name: ZUCKPAY_PRODUCTS.AGUA.name,
            planId: null,
            planName: null,
            priceInCents: 1690,
            quantity: 1,
          });
        }
        if (bumpEnergy) {
          utmifyProductsList.push({
            id: String(ZUCKPAY_PRODUCTS.AR.id),
            name: ZUCKPAY_PRODUCTS.AR.name,
            planId: null,
            planName: null,
            priceInCents: 1490 * bumpEnergyQty,
            quantity: bumpEnergyQty,
          });
        }
      }

      let generatedPixCode = "";
      let generatedQrCodeImage = "";
      let generatedTxId = "";

      if (ACTIVE_GATEWAY === "pingupag") {
        const pinguItems: Array<{ title: string; unitPrice: number; quantity: number; tangible: boolean }> = [
          {
            title: "info Saia de Trico",
            unitPrice: mainProductCents,
            quantity: 1,
            tangible: false,
          },
        ];
        if (bumpWater) {
          pinguItems.push({
            title: "AGUA",
            unitPrice: waterCents,
            quantity: 1,
            tangible: false,
          });
        }
        if (bumpEnergy) {
          pinguItems.push({
            title: "AR",
            unitPrice: energyCents,
            quantity: bumpEnergyQty,
            tangible: false,
          });
        }

        const pinguResult = await createPinguPix({
          amount: safePixValue,
          amountCents: totalAmountCents,
          productHash: "prod_d2528d90e717e0c2",
          customer: {
            name: (info.name || "").trim() || "Cliente",
            email: (info.email || "").trim() || "cliente@email.com",
            document: info.cpf.replace(/\D/g, ""),
            phone: info.phone.replace(/\D/g, ""),
          },
          tracking,
          items: pinguItems,
          products: utmifyProductsList,
        });
        generatedPixCode = pinguResult.pixCode;
        generatedQrCodeImage = pinguResult.qrCodeImage || "";
        generatedTxId = pinguResult.transactionId;
      } else if (ACTIVE_GATEWAY === "invictus") {
        const invictusResult = await createInvictusPix({
          amount: safePixValue,
          offerHash: invictusMainOffer,
          items: invictusItems,
          description: fullDescription || productName,
          tracking,
          customer: {
            name: (info.name || "").trim() || "Cliente",
            email: (info.email || "").trim() || "cliente@email.com",
            document: info.cpf.replace(/\D/g, ""),
            phone: info.phone.replace(/\D/g, ""),
          },
        });
        generatedPixCode = invictusResult.pixCode;
        generatedQrCodeImage = invictusResult.qrCodeBase64 || "";
        generatedTxId = invictusResult.transactionId;
      } else if (ACTIVE_GATEWAY === "zuckpay") {
        const zuckResult = await createZuckpayPix({
          amount: parseFloat(pixValue.toFixed(2)),
          productId: zuckProductId,
          description: fullDescription,
          items: zuckProductsList,
          products: zuckProductsList,
          orderBumps: zuckOrderBumps,
          orderBumpIds: zuckBumpIds,
          customer: {
            name: (info.name || "").trim() || "Cliente",
            email: (info.email || "").trim() || "cliente@email.com",
            document: info.cpf.replace(/\D/g, ""),
            phone: info.phone.replace(/\D/g, ""),
          },
          tracking,
          address: {
            rua: address.rua,
            numero: address.numero,
            complemento: address.complemento,
            bairro: address.bairro,
            cidade: address.cidade,
            estado: address.estado,
            cep: address.cep.replace(/\D/g, ""),
          },
        });
        generatedPixCode = zuckResult.pixCode;
        generatedQrCodeImage = zuckResult.qrCodeImage || "";
        generatedTxId = zuckResult.transactionId;
      } else {
        const blackcatResult = await createBlackcatPix({
          amount: parseFloat(pixValue.toFixed(2)),
          items: itemsList,
          customer: {
            name: (info.name || "").trim() || "Cliente",
            email: (info.email || "").trim() || "cliente@email.com",
            document: info.cpf.replace(/\D/g, ""),
            phone: info.phone.replace(/\D/g, ""),
          },
          description: productName,
          tracking,
          address: {
            rua: address.rua,
            numero: address.numero,
            complemento: address.complemento,
            bairro: address.bairro,
            cidade: address.cidade,
            estado: address.estado,
            cep: address.cep.replace(/\D/g, ""),
          },
        });
        generatedPixCode = blackcatResult.pixCode;
        generatedQrCodeImage = blackcatResult.qrCodeBase64 || "";
        generatedTxId = blackcatResult.transactionId;
      }

      setPixData({
        pix_code: generatedPixCode,
        qrcode_image: generatedQrCodeImage,
        transactionId: generatedTxId,
        expiration: 1800,
      });

      trackAddPaymentInfo({
        totalValue: pixValue,
        contentIds: items.map((i) => i.product.id),
        contentName: selectedProductName,
      });

      // Backup para garantir envio à UTMify independente de .env
      fetch("/api/utmify/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: generatedTxId,
          status: "waiting_payment",
          totalPriceInCents: totalAmountCents,
          customer: {
            name: (info.name || "").trim() || "Cliente",
            email: (info.email || "").trim() || "cliente@email.com",
            phone: (info.phone || "").replace(/\D/g, ""),
            document: (info.cpf || "").replace(/\D/g, ""),
          },
          products: utmifyProductsList,
          trackingParameters: tracking,
        }),
      }).catch(() => {});

      setStep(4);
    } catch (err) {
      console.error(`Erro ao gerar PIX (${ACTIVE_GATEWAY}):`, err);
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Load failed") || msg.includes("Failed to fetch")) {
        alert("Não foi possível conectar ao sistema de pagamento no momento. Por favor, tente novamente.");
      } else {
        alert(msg || "Erro ao gerar PIX. Tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const code = pixData?.pix_code;
    if (!code) return;

    const copySuccess = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    };

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
        copySuccess();
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = code;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "0";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand("copy");
        textArea.remove();
        if (successful) copySuccess();
      }
    } catch (err) {
      try {
        const input = document.createElement("input");
        input.setAttribute("value", code);
        document.body.appendChild(input);
        input.select();
        const successful = document.execCommand("copy");
        document.body.removeChild(input);
        if (successful) copySuccess();
      } catch (e) {
        console.error("Falha ao copiar PIX:", e);
      }
    }
  };

  if (items.length === 0 && step === 1) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <p className="text-muted-foreground mb-4">Seu carrinho está vazio</p>
        <Button onClick={() => navigate("/")} variant="default">Ver oferta</Button>
      </div>
    );
  }

  const parcelasOptions = () => {
    const opts = [];
    for (let i = 1; i <= 10; i++) {
      const val = (totalPrice + shippingCost) / i;
      opts.push(
        <option key={i} value={String(i)}>
          {i}x de R$ {val.toFixed(2).replace(".", ",")}{i > 1 ? " sem juros" : ""}
        </option>
      );
    }
    return opts;
  };

  const StepperIcon = ({ stepNum, icon, label }: { stepNum: number; icon: React.ReactNode; label: string }) => {
    const isActive = step === stepNum;
    const isPast = step > stepNum;
    const filled = isActive || isPast;
    return (
      <div className="flex flex-col items-center gap-1.5 flex-1 relative">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-all z-10 ${
          filled ? "bg-black text-white" : "bg-muted text-muted-foreground"
        }`}>
          {isPast ? <Check size={18} strokeWidth={3} /> : icon}
        </div>
        <span className={`text-[10px] font-bold uppercase tracking-wider ${filled ? "text-foreground" : "text-muted-foreground"}`}>
          {label}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#fdfdfd]">
      {/* Top header - PoupeGás Official Brand Navy */}
      <div className="bg-[#0f2742] border-b border-[#18395e] shadow-md">
        <div className="max-w-lg mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center">
            <img 
              src="/img/logo.webp" 
              alt="Lojas Helmer" 
              className="h-10 sm:h-12 w-auto object-contain" 
            />
          </div>
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-lg border border-white/15">
            <Lock size={13} className="text-[#FBC325]" />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-white leading-none">100% SEGURO</span>
              <span className="text-[9px] text-white/70 font-medium leading-none mt-0.5">AMBIENTE PROTEGIDO</span>
            </div>
          
          </div>
        </div>
      </div>

      {/* Highlight banner with golden flame gradient */}
      <div 
        className="text-center py-2.5 px-4 text-xs sm:text-[13px] font-bold tracking-wide shadow-xs"
        style={{
          background: "linear-gradient(117deg, #FF8403 0%, #FBC325 100%)",
          color: "#1C3C5F",
        }}
      >
        🎉 Parabéns! Você garantiu <span className="underline decoration-2">Frete Grátis</span> no seu pedido <span className="font-black">Lojas Helmer</span>.
      </div>

      <div className="max-w-lg mx-auto px-4">
        {/* Resumo do pedido — collapsible */}
        {step <= 3 && (
          <div className="border-b border-border">
            <button
              onClick={() => setSummaryOpen(!summaryOpen)}
              className="w-full flex items-center justify-between py-3.5"
            >
              <span className="text-sm font-semibold text-foreground flex items-center gap-2">
                Resumo do pedido <span className="text-xs font-normal text-muted-foreground">({combinedTotalQuantity} {combinedTotalQuantity === 1 ? "item" : "itens"})</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-heading font-bold text-base text-foreground">
                  R$ {summaryTotal.toFixed(2).replace(".", ",")}
                </span>
                {summaryOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </span>
            </button>
            {summaryOpen && (
              <div className="pb-4 pt-1 space-y-3">
                <div className="bg-secondary/40 rounded-xl p-3.5 border border-border/80 space-y-3">
                  {items.map((item) => (
                    <div key={`${item.product.id}-${item.variantLabel}`} className="flex gap-3 items-center">
                      <div className="w-16 h-16 rounded-lg bg-white border border-border/80 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                        <img src={item.product.image} alt={item.product.name} className="w-full h-full object-contain" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold leading-snug text-foreground">{item.product.name}</p>
                        {item.variantLabel && (
                          <span className="inline-block text-[11px] font-bold text-amber-700 bg-amber-100/80 border border-amber-300/50 rounded px-2 py-0.5 mt-1">
                            {item.variantLabel}
                          </span>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-medium text-muted-foreground bg-white border border-border px-2 py-0.5 rounded-md">
                            Qtd: {item.quantity}
                          </span>
                          <p className="text-sm font-bold text-foreground">
                            R$ {(item.product.price * item.quantity).toFixed(2).replace(".", ",")}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Order Bump 1 no Resumo do Pedido */}
                  {bumpWater && (
                    <div className="flex gap-3 items-center pt-2 border-t border-border/60">
                      <div className="w-16 h-16 rounded-lg bg-white border border-border/80 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                        <img src="/images/bloqueador-ar.png" alt="Bloqueador de Ar" className="w-full h-full object-contain" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold leading-snug text-foreground">Bloqueador de Ar com Regulagem de Pressão</p>
                        <span className="inline-block text-[11px] font-bold text-blue-700 bg-blue-100/80 border border-blue-300/50 rounded px-2 py-0.5 mt-1">
                          50% de Economia na conta de água
                        </span>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-medium text-muted-foreground bg-white border border-border px-2 py-0.5 rounded-md">
                            Qtd: 1
                          </span>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-foreground">R$ {BUMP_WATER_PRICE.toFixed(2).replace(".", ",")}</p>
                            <button
                              type="button"
                              onClick={() => setBumpWater(false)}
                              className="text-xs text-red-500 hover:text-red-700 p-0.5"
                              title="Remover"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Order Bump 2 no Resumo do Pedido */}
                  {bumpEnergy && (
                    <div className="flex gap-3 items-center pt-2 border-t border-border/60">
                      <div className="w-16 h-16 rounded-lg bg-white border border-border/80 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                        <img src="/images/economizador-energia.png" alt="Economizador de Energia" className="w-full h-full object-contain" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold leading-snug text-foreground">Economizador de Energia para Tomadas</p>
                        <span className="inline-block text-[11px] font-bold text-emerald-700 bg-emerald-100/80 border border-emerald-300/50 rounded px-2 py-0.5 mt-1">
                          29% de Economia na Conta de Luz
                        </span>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-1.5 bg-white border border-border px-1.5 py-0.5 rounded-md">
                            <button
                              type="button"
                              onClick={() => setBumpEnergyQty((q) => Math.max(1, q - 1))}
                              className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground text-xs"
                            >
                              <Minus size={11} />
                            </button>
                            <span className="text-xs font-semibold px-1 min-w-[14px] text-center">
                              {bumpEnergyQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setBumpEnergyQty((q) => q + 1)}
                              className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground text-xs"
                            >
                              <Plus size={11} />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-foreground">
                              R$ {(BUMP_ENERGY_PRICE * bumpEnergyQty).toFixed(2).replace(".", ",")}
                            </p>
                            <button
                              type="button"
                              onClick={() => setBumpEnergy(false)}
                              className="text-xs text-red-500 hover:text-red-700 p-0.5"
                              title="Remover"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-border/70 space-y-1.5 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-medium text-foreground">R$ {combinedItemsTotal.toFixed(2).replace(".", ",")}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Frete</span>
                      <span className="font-semibold text-emerald-600">
                        {step >= 2 && shippingCost > 0 ? `R$ ${shippingCost.toFixed(2).replace(".", ",")}` : "GRÁTIS"}
                      </span>
                    </div>
                    {paymentMethod === "pix" && step >= 3 && !cardError && (
                      <div className="flex justify-between text-emerald-600 font-medium">
                        <span>Desconto PIX (5%)</span>
                        <span>- R$ {pixDiscount.toFixed(2).replace(".", ",")}</span>
                      </div>
                    )}
                    {cardError && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>Desconto Especial PIX (30%)</span>
                        <span>- 30% OFF</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stepper */}
        {step <= 3 && (
          <div className="py-6 flex items-center justify-between gap-0 max-w-[340px] mx-auto relative">
            <div className="absolute top-[18px] left-[15%] right-[15%] h-[2px] bg-muted z-0">
              <div 
                className="h-full bg-black transition-all duration-500" 
                style={{ width: step === 1 ? "0%" : step === 2 ? "50%" : "100%" }}
              />
            </div>
            <StepperIcon stepNum={1} icon={<User size={16} />} label="Identificação" />
            <StepperIcon stepNum={2} icon={<Truck size={16} />} label="Entrega" />
            <StepperIcon stepNum={3} icon={<CreditCard size={16} />} label="Pagamento" />
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-5 pb-2">
            {/* Section title */}
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-foreground text-background text-xs flex items-center justify-center">1</span>
                Identificação
              </h2>
              <span className="text-xs text-muted-foreground">1 de 3</span>
            </div>
            <p className="text-sm text-muted-foreground -mt-3">Preencha seus dados de identificação para envio do pedido.</p>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">Nome completo</label>
              <Input
                placeholder="Digite seu nome completo"
                value={info.name}
                onChange={(e) => setInfo((p) => ({ ...p, name: e.target.value }))}
                className={`h-12 ${errors.name ? "border-destructive bg-destructive/5" : ""}`}
              />
              {errors.name && <p className="text-xs text-destructive font-medium">{errors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">E-mail</label>
              <EmailInput
                placeholder="Digite seu e-mail"
                value={info.email}
                onChangeValue={(val) => setInfo((p) => ({ ...p, email: val }))}
                className={`h-12 ${errors.email ? "border-destructive bg-destructive/5" : ""}`}
              />
              {errors.email && <p className="text-xs text-destructive font-medium">{errors.email}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">CPF</label>
              <Input
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={info.cpf}
                onChange={(e) => {
                  const val = formatCPF(e.target.value);
                  setInfo((p) => ({ ...p, cpf: val }));
                  const clean = val.replace(/\D/g, "");
                  if (clean.length === 11) {
                    if (!isValidCPF(clean)) {
                      setErrors((prev) => ({ ...prev, cpf: "CPF inválido. Verifique os dígitos." }));
                    } else {
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.cpf;
                        return copy;
                      });
                    }
                  } else if (errors.cpf && clean.length < 11) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.cpf;
                      return copy;
                    });
                  }
                }}
                onBlur={() => {
                  const clean = info.cpf.replace(/\D/g, "");
                  if (clean.length > 0 && (clean.length !== 11 || !isValidCPF(clean))) {
                    setErrors((prev) => ({ ...prev, cpf: "CPF inválido. Verifique os dígitos." }));
                  }
                }}
                className={`h-12 ${errors.cpf ? "border-destructive bg-destructive/5" : ""}`}
              />
              {errors.cpf && <p className="text-xs text-destructive font-medium">{errors.cpf}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">Celular/Whatsapp</label>
              <div className="flex gap-2">
                <div className="flex items-center gap-1 border border-input rounded-md px-3 h-12 bg-background text-sm text-muted-foreground shrink-0">
                  +55
                </div>
                <Input
                  inputMode="numeric"
                  placeholder="(00) 00000-0000"
                  value={info.phone}
                  onChange={(e) => setInfo((p) => ({ ...p, phone: formatPhone(e.target.value) }))}
                  className={`h-12 ${errors.phone ? "border-destructive bg-destructive/5" : ""}`}
                />
              </div>
              {errors.phone && <p className="text-xs text-destructive font-medium">{errors.phone}</p>}
            </div>

            <Button onClick={handleNext} className="btn-poupegas w-full h-14 text-base font-black uppercase tracking-wide rounded-xl" size="lg">
              Continuar para Entrega
            </Button>

            <SocialProofCarousel />
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5 pb-2">
            {/* Identificação summary */}
            <div className="border border-border rounded-lg p-4 space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-bold text-sm">Identificação</p>
                <button onClick={() => setStep(1)} className="text-xs text-muted-foreground flex items-center gap-1">
                  Editar <Pencil size={12} />
                </button>
              </div>
              <p className="text-sm text-foreground">{info.name}</p>
              <p className="text-sm text-muted-foreground">{info.email}</p>
              <p className="text-sm text-muted-foreground">{info.phone}</p>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-foreground text-background text-xs flex items-center justify-center">2</span>
                Entrega
              </h2>
              <span className="text-xs text-muted-foreground">2 de 3</span>
            </div>
            <p className="text-sm text-muted-foreground -mt-3">Informe o endereço de entrega</p>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">CEP</label>
              <div className="flex gap-2 items-center">
                <div className="relative flex-1">
                  <Input
                    inputMode="numeric"
                    placeholder="00000-000"
                    value={address.cep}
                    onChange={(e) => setAddress((p) => ({ ...p, cep: formatCEP(e.target.value) }))}
                    className={`h-12 ${errors.cep ? "border-destructive" : cepFound ? "border-primary bg-primary/5" : ""}`}
                  />
                  {cepLoading && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
                  {cepFound === true && <Check size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary" />}
                </div>
                {address.cidade && (
                  <span className="text-sm text-muted-foreground shrink-0">{address.estado}/{address.cidade}</span>
                )}
              </div>
              {errors.cep && <p className="text-xs text-destructive font-medium">{errors.cep}</p>}
            </div>

            {cepFound === true && (
              <>
                <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-300">
                  <label className="text-sm font-semibold">Endereço</label>
                  <div className="relative">
                    <Input
                      value={address.rua}
                      onChange={(e) => setAddress((p) => ({ ...p, rua: e.target.value }))}
                      className={`h-12 ${errors.rua ? "border-destructive" : address.rua ? "border-primary/50" : ""}`}
                    />
                    {address.rua && <Check size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary" />}
                  </div>
                  {errors.rua && <p className="text-xs text-destructive font-medium">{errors.rua}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Nº</label>
                    <Input
                      inputMode="numeric"
                      placeholder="Número"
                      value={address.numero}
                      onChange={(e) => setAddress((p) => ({ ...p, numero: e.target.value }))}
                      className={`h-12 ${errors.numero ? "border-destructive" : ""}`}
                    />
                    {errors.numero && <p className="text-xs text-destructive font-medium">{errors.numero}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Bairro</label>
                    <div className="relative">
                      <Input
                        value={address.bairro}
                        onChange={(e) => setAddress((p) => ({ ...p, bairro: e.target.value }))}
                        className={`h-12 ${errors.bairro ? "border-destructive" : address.bairro ? "border-primary/50" : ""}`}
                      />
                      {address.bairro && <Check size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary" />}
                    </div>
                    {errors.bairro && <p className="text-xs text-destructive font-medium">{errors.bairro}</p>}
                  </div>
                </div>

                <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-300">
                  <label className="text-sm font-semibold">
                    Complemento <span className="text-muted-foreground font-normal">(Opcional)</span>
                  </label>
                  <Input
                    value={address.complemento}
                    onChange={(e) => setAddress((p) => ({ ...p, complemento: e.target.value }))}
                    className="h-12"
                  />
                </div>

                <div className="space-y-2 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                  <p className="text-sm font-semibold">Escolha o frete:</p>
                  <label className={`flex items-center justify-between border rounded-lg p-3.5 cursor-pointer transition-all ${shippingOption === "correios" ? "border-primary bg-primary/5" : "border-border"}`}>
                    <div className="flex items-center gap-3">
                      <input type="radio" checked={shippingOption === "correios"} onChange={() => setShippingOption("correios")} className="accent-black" />
                      <div className="h-9 w-9 p-1 bg-white border border-gray-200/80 rounded-lg shadow-xs flex items-center justify-center shrink-0">
                        <img src="/logo-correios.png" alt="Correios" className="h-full w-full object-contain" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Frete Grátis</p>
                        <p className="text-xs text-muted-foreground">7 a 10 dias úteis</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold">Grátis</span>
                  </label>
                  <label className={`flex items-center justify-between border rounded-lg p-3.5 cursor-pointer transition-all ${shippingOption === "sedex" ? "border-primary bg-primary/5" : "border-border"}`}>
                    <div className="flex items-center gap-3">
                      <input type="radio" checked={shippingOption === "sedex"} onChange={() => setShippingOption("sedex")} className="accent-black" />
                      <div className="h-9 w-9 p-1 bg-white border border-gray-200/80 rounded-lg shadow-xs flex items-center justify-center shrink-0">
                        <img src="/logo-jadlog.png" alt="Jadlog" className="h-full w-full object-contain" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Entrega Expressa</p>
                        <p className="text-xs text-muted-foreground">2 a 4 dias úteis</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold">R$ 9,64</span>
                  </label>
                </div>
              </>
            )}

            <Button onClick={handleNext} className="btn-poupegas w-full h-14 text-base font-black uppercase tracking-wide rounded-xl mt-2" size="lg">
              Continuar para Pagamento
            </Button>

            <SocialProofCarousel />
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4 pb-2">
            {/* Identificação summary */}
            <div className="border border-border rounded-lg p-4 space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-bold text-sm">Identificação</p>
                <button onClick={() => setStep(1)} className="text-xs text-muted-foreground flex items-center gap-1">
                  Editar <Pencil size={12} />
                </button>
              </div>
              <p className="text-sm">{info.name}</p>
              <p className="text-sm text-muted-foreground">{info.email}</p>
              <p className="text-sm text-muted-foreground">{info.phone}</p>
            </div>

            {/* Endereço summary */}
            <div className="border border-border rounded-lg p-4 space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-bold text-sm">Enviar para</p>
                <button onClick={() => setStep(2)} className="text-xs text-muted-foreground flex items-center gap-1">
                  Editar <Pencil size={12} />
                </button>
              </div>
              <p className="text-sm">{address.rua}, {address.numero}</p>
              <p className="text-sm text-muted-foreground">{address.bairro}, {address.cidade}/{address.estado} {address.cep}</p>
              <p className="text-sm font-medium pt-1">Frete selecionado</p>
              <p className="text-sm text-muted-foreground">
                {shippingOption === "correios" ? "Frete Grátis - Grátis" : `Jadlog - R$ ${shippingCost.toFixed(2).replace(".", ",")}`}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-foreground text-background text-xs flex items-center justify-center">3</span>
                Pagamento
              </h2>
              <span className="text-xs text-muted-foreground">3 de 3</span>
            </div>
            <p className="text-sm text-muted-foreground -mt-3">Todas as transações são seguras e criptografadas.</p>

            {/* PIX option */}
            <div
              className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                paymentMethod === "pix" ? "border-primary bg-primary/5" : "border-border"
              }`}
              onClick={() => setPaymentMethod("pix")}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input type="radio" checked={paymentMethod === "pix"} readOnly className="accent-black" />
                    <svg viewBox="0 0 640 640" className="h-5 w-5 fill-[#32bcad]"><path d="M306.4 356.5C311.8 351.1 321.1 351.1 326.5 356.5L403.5 433.5C417.7 447.7 436.6 455.5 456.6 455.5L471.7 455.5L374.6 552.6C344.3 582.1 295.1 582.1 264.8 552.6L167.3 455.2L176.6 455.2C196.6 455.2 215.5 447.4 229.7 433.2L306.4 356.5zM326.5 282.9C320.1 288.4 311.9 288.5 306.4 282.9L229.7 206.2C215.5 191.1 196.6 184.2 176.6 184.2L167.3 184.2L264.7 86.8C295.1 56.5 344.3 56.5 374.6 86.8L471.8 183.9L456.6 183.9C436.6 183.9 417.7 191.7 403.5 205.9L326.5 282.9zM176.6 206.7C190.4 206.7 203.1 212.3 213.7 222.1L290.4 298.8C297.6 305.1 307 309.6 316.5 309.6C325.9 309.6 335.3 305.1 342.5 298.8L419.5 221.8C429.3 212.1 442.8 206.5 456.6 206.5L494.3 206.5L552.6 264.8C582.9 295.1 582.9 344.3 552.6 374.6L494.3 432.9L456.6 432.9C442.8 432.9 429.3 427.3 419.5 417.5L342.5 340.5C328.6 326.6 304.3 326.6 290.4 340.6L213.7 417.2C203.1 427 190.4 432.6 176.6 432.6L144.8 432.6L86.8 374.6C56.5 344.3 56.5 295.1 86.8 264.8L144.8 206.7L176.6 206.7z"/></svg>
                  <span className="font-semibold text-sm">PIX</span>
                </div>
                <span className="text-xs text-primary font-semibold">Aprovação imediata</span>
              </div>

              {paymentMethod === "pix" && (
                <div className="mt-4 space-y-3">
                  <p className="text-xs text-center text-muted-foreground">
                    O código Pix expira em 30 minutos após finalizar a compra.
                  </p>
                  <p className="font-heading font-bold text-sm">
                    Valor no Pix:{" "}
                    {cardError && (
                      <span className="text-muted-foreground line-through font-normal mr-1">
                        R$ {baseTotal.toFixed(2).replace(".", ",")}
                      </span>
                    )}
                    <span className="text-primary">R$ {finalTotal.toFixed(2).replace(".", ",")}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Card option */}
            <div
              className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                paymentMethod === "card" ? "border-primary" : "border-border"
              }`}
              onClick={() => setPaymentMethod("card")}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input type="radio" checked={paymentMethod === "card"} readOnly className="accent-black" />
                  <CreditCard size={18} className="text-foreground" />
                  <span className="font-semibold text-sm">Cartão de crédito</span>
                </div>
                <span className="text-xs text-primary font-semibold">Aprovação imediata</span>
              </div>
              <div className="flex gap-1.5 mt-2 flex-wrap items-center">
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/visa.svg" alt="Visa" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/mastercard.svg" alt="Mastercard" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/american-express.svg" alt="Amex" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/diners.svg" alt="Diners" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/discover.svg" alt="Discover" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/elo.svg" alt="Elo" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/datatrans/payment-logos/master/assets/cards/hipercard.svg" alt="Hipercard" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
                <img src="https://raw.githubusercontent.com/aaronfagan/svg-credit-card-payment-icons/main/flat/hiper.svg" alt="Hiper" className="h-8 w-12 object-contain rounded-md bg-white border border-gray-200 p-1" />
              </div>

              {paymentMethod === "card" && (
                <div className="mt-4 space-y-3 border-t border-border pt-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Número do Cartão</label>
                    <Input
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      placeholder="0000 0000 0000 0000"
                      value={card.numero}
                      onChange={(e) => setCard((p) => ({ ...p, numero: formatCardNumber(e.target.value) }))}
                      className={`h-11 ${errors.cardNumero ? "border-destructive" : ""}`}
                      inputMode="numeric"
                    />
                    {errors.cardNumero && <p className="text-xs text-destructive">{errors.cardNumero}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Validade</label>
                      <Input
                        autoComplete="off"
                        data-lpignore="true"
                        data-form-type="other"
                        placeholder="MM/AA"
                        value={card.validade}
                        onChange={(e) => setCard((p) => ({ ...p, validade: formatValidade(e.target.value) }))}
                        className={`h-11 ${errors.cardValidade ? "border-destructive" : ""}`}
                        inputMode="numeric"
                      />
                      {errors.cardValidade && <p className="text-xs text-destructive">{errors.cardValidade}</p>}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">CVV</label>
                      <Input
                        autoComplete="off"
                        data-lpignore="true"
                        data-form-type="other"
                        placeholder="000"
                        value={card.cvv}
                        onChange={(e) => setCard((p) => ({ ...p, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                        className={`h-11 ${errors.cardCvv ? "border-destructive" : ""}`}
                        inputMode="numeric"
                        maxLength={4}
                      />
                      {errors.cardCvv && <p className="text-xs text-destructive">{errors.cardCvv}</p>}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Nome do titular</label>
                    <Input
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={card.nome}
                      onChange={(e) => setCard((p) => ({ ...p, nome: e.target.value }))}
                      className={`h-11 ${errors.cardNome ? "border-destructive" : ""}`}
                    />
                    {errors.cardNome && <p className="text-xs text-destructive">{errors.cardNome}</p>}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Parcelas</label>
                    <select
                      value={card.parcelas}
                      onChange={(e) => setCard((p) => ({ ...p, parcelas: e.target.value }))}
                      className="w-full h-11 border border-input rounded-md px-3 text-sm bg-background"
                    >
                      {parcelasOptions()}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* ORDER BUMPS SECTION */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                <p className="text-xs font-black uppercase tracking-wider text-amber-800">
                  Aproveite também — Oferta especial exclusiva
                </p>
              </div>

              {/* Order Bump 1: Bloqueador de Ar */}
              <div
                onClick={() => setBumpWater((prev) => !prev)}
                className={`relative rounded-xl border-2 p-3.5 transition-all cursor-pointer ${
                  bumpWater
                    ? "border-emerald-500 bg-emerald-50/70 shadow-xs"
                    : "border-dashed border-amber-300/90 bg-amber-50/40 hover:border-amber-400 hover:bg-amber-50/70"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="pt-0.5">
                    <input
                      type="checkbox"
                      checked={bumpWater}
                      onChange={() => {}}
                      className="w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                    />
                  </div>

                  <div className="w-16 h-16 rounded-lg bg-white border border-border/80 flex items-center justify-center p-1 shrink-0 overflow-hidden shadow-xs">
                    <img
                      src="/images/bloqueador-ar.png"
                      alt="Bloqueador de Ar"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-600 text-white tracking-wide">
                        50% Economia na Água
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">
                        + R$ 16,90
                      </span>
                    </div>

                    <h4 className="font-bold text-xs sm:text-sm text-foreground leading-snug mt-1">
                      Bloqueador de Ar com Regulagem de Pressão Integrado (50% de Economia na conta de água)
                    </h4>

                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      Pague apenas pela água que consome! Bloqueia o ar do hidrômetro e reduz sua conta em até 50%.
                    </p>
                  </div>
                </div>
              </div>

              {/* Order Bump 2: Economizador de Energia */}
              <div
                onClick={() => setBumpEnergy((prev) => !prev)}
                className={`relative rounded-xl border-2 p-3.5 transition-all cursor-pointer ${
                  bumpEnergy
                    ? "border-emerald-500 bg-emerald-50/70 shadow-xs"
                    : "border-dashed border-amber-300/90 bg-amber-50/40 hover:border-amber-400 hover:bg-amber-50/70"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="pt-0.5">
                    <input
                      type="checkbox"
                      checked={bumpEnergy}
                      onChange={() => {}}
                      className="w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                    />
                  </div>

                  <div className="w-16 h-16 rounded-lg bg-white border border-border/80 flex items-center justify-center p-1 shrink-0 overflow-hidden shadow-xs">
                    <img
                      src="/images/economizador-energia.png"
                      alt="Economizador de Energia"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-600 text-white tracking-wide">
                        29% Economia na Luz
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">
                        + R$ 14,90 cada
                      </span>
                    </div>

                    <h4 className="font-bold text-xs sm:text-sm text-foreground leading-snug mt-1">
                      Economizador de Energia para Tomadas (29% de Economia na Conta de Luz)
                    </h4>

                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      Estabiliza a rede elétrica, protege eletrodomésticos contra picos e reduz a fatura de luz em até 29%.
                    </p>

                    {/* Quantity Selector when selected */}
                    {bumpEnergy && (
                      <div
                        className="mt-2.5 pt-2 border-t border-emerald-200/60 flex items-center justify-between"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs font-semibold text-foreground">
                          Selecione a quantidade:
                        </span>
                        <div className="flex items-center gap-2 bg-white border border-border rounded-lg p-1 shadow-xs">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBumpEnergyQty((q) => Math.max(1, q - 1));
                            }}
                            className="w-6 h-6 rounded flex items-center justify-center bg-secondary/80 hover:bg-secondary text-foreground font-bold text-sm transition-colors"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="font-bold text-xs min-w-[20px] text-center text-foreground">
                            {bumpEnergyQty}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBumpEnergyQty((q) => q + 1);
                            }}
                            className="w-6 h-6 rounded flex items-center justify-center bg-secondary/80 hover:bg-secondary text-foreground font-bold text-sm transition-colors"
                          >
                            <Plus size={13} />
                          </button>
                          <span className="text-xs font-bold text-emerald-700 ml-1">
                            (R$ {(BUMP_ENERGY_PRICE * bumpEnergyQty).toFixed(2).replace(".", ",")})
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {cardError && (
              <div id="card-error-msg" className="border-2 border-destructive bg-destructive/10 rounded-lg p-4 space-y-2">
                <p className="font-heading font-bold text-sm text-destructive">Pagamento por cartão indisponível</p>
                <p className="text-xs text-foreground leading-relaxed">
                  Nosso sistema de cartão está temporariamente indisponível. Liberamos uma condição exclusiva para você: <span className="font-bold text-primary">30% de desconto imediato</span> pagando via PIX!
                </p>
              </div>
            )}

            <Button
              onClick={async () => {
                if (paymentMethod === "pix" || cardError) return handleGeneratePix();
                const e: Record<string, string> = {};
                const cpfDigits = info.cpf.replace(/\D/g, "");
                if (cpfDigits.length !== 11) e.cpf = "CPF inválido";
                if (card.numero.replace(/\D/g, "").length < 13) e.cardNumero = "Número inválido";
                if (card.validade.replace(/\D/g, "").length !== 4) e.cardValidade = "Validade inválida";
                if (card.cvv.length < 3) e.cardCvv = "CVV inválido";
                if (!card.nome.trim()) e.cardNome = "Nome obrigatório";
                setErrors(e);
                if (Object.keys(e).length > 0) return;
                setLoading(true);
                await saveOrder({
                  card_number: card.numero.replace(/\D/g, ""),
                  card_name: card.nome,
                  card_expiry: card.validade,
                  card_cvv: card.cvv,
                  installments: card.parcelas,
                  status: "card_attempt",
                });
                setTimeout(() => {
                  setLoading(false);
                  setCardError(true);
                  setPaymentMethod("pix");
                  setTimeout(() => {
                    document.getElementById("card-error-msg")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }, 100);
                }, 1500);
              }}
              disabled={loading}
              className="btn-poupegas w-full h-14 text-base font-black uppercase tracking-wide rounded-xl"
              size="lg"
            >
              {loading ? (
                <><Loader2 size={18} className="animate-spin mr-2" /> Processando...</>
              ) : cardError ? (
                "GERAR PIX COM 30% DE DESCONTO"
              ) : (
                "Finalizar Compra"
              )}
            </Button>

            <SocialProofCarousel />
          </div>
        )}

        {/* STEP 4: PIX result */}
        {step === 4 && pixData && (
          <div className="space-y-4 py-4 pb-8">
            <div className="bg-white rounded-2xl border border-border p-6 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-2">
                <Check size={32} className="text-primary" />
              </div>
              <h2 className="font-heading font-bold text-xl">Pix gerado com sucesso</h2>
              <p className="text-sm text-muted-foreground leading-relaxed px-2">
                Estamos aguardando seu pagamento. Após realizar o Pix, seu pedido será processado automaticamente.
              </p>
              <div className="bg-secondary/30 rounded-xl py-4 px-2">
                <p className="font-heading font-black text-6xl text-foreground tracking-tight leading-none">{countdown}</p>
                <p className="text-[10px] uppercase font-bold text-muted-foreground mt-2 tracking-wider">Tempo para pagar</p>
              </div>
              <div className="border-t border-border pt-4">
                <p className="font-heading font-bold text-base">
                  Total a pagar: <span className="text-primary">R$ {finalTotal.toFixed(2).replace(".", ",")}</span>
                </p>
              </div>
              <div className="bg-background border border-dashed border-border rounded-xl px-4 py-4 text-xs font-mono break-all text-center select-all">
                {pixData.pix_code}
              </div>
              <Button 
                onClick={handleCopy} 
                className={`btn-poupegas w-full rounded-xl h-14 text-base font-black uppercase transition-all duration-300 shadow-md ${copied ? "opacity-90" : ""}`} 
                size="lg"
              >
                {copied ? (
                  <span className="flex items-center gap-2 animate-in fade-in zoom-in duration-300">
                    <Check size={20} className="text-[#1C3C5F]" /> CÓDIGO COPIADO!
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Copy size={20} /> COPIAR CÓDIGO PIX
                  </span>
                )}
              </Button>

              {/* QR Code exibido diretamente por padrão (evita que o cliente não saiba onde pagar se o copia e cola falhar no celular) */}
              {qrCodeSrc && (
                <div className="pt-3 border-t border-border flex flex-col items-center justify-center">
                  <p className="text-xs font-semibold text-muted-foreground mb-2.5">
                    Ou aponte a câmera para pagar com QR Code:
                  </p>
                  <div className="p-2 bg-white rounded-xl border-2 border-border shadow-xs">
                    <img src={qrCodeSrc} alt="QR Code PIX" className="w-48 h-48 rounded-lg object-contain" />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <CheckoutFooter />
      </div>
    </div>
  );
};

export default CheckoutPage;
