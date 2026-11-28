import React, { createContext, useContext, useState, useCallback, useEffect } from "react";

interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  category: string;
  rating: number;
  reviews: number;
  description: string;
  features: string[];
  inStock: boolean;
  badge?: string;
  zuckHash?: string;
  offerHash?: string;
}

interface CartItem {
  product: Product;
  quantity: number;
  variantLabel?: string;
}

interface CartContextType {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (product: Product, variantLabel?: string) => void;
  removeItem: (productId: string, variantLabel?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantLabel?: string) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const CART_STORAGE_KEY = "checkout_cart_items";

const DEFAULT_PRODUCT: CartItem = {
  product: {
    id: "poupegas-01-economizador",
    name: "POUPEGAS - Economizador de Gas para fogao residencial",
    price: 39.90,
    originalPrice: 99.90,
    image: "/images/Produto_poupegas.webp",
    images: ["/images/Produto_poupegas.webp"],
    category: "Cozinha",
    rating: 4.9,
    reviews: 1207,
    description: "Economizador de gas residencial POUPEGAS.",
    features: ["Frete gratis", "Facil instalacao", "1 ano de garantia", "5 anos de validade"],
    inStock: true,
    badge: "OFERTA",
    offerHash: "off_01m5kxh7zxvff29296d66aa04p",
  },
  quantity: 1,
  variantLabel: "01 ECONOMIZADOR",
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
      return [DEFAULT_PRODUCT];
    } catch {
      return [DEFAULT_PRODUCT];
    }
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((product: Product, variantLabel?: string) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id && i.variantLabel === variantLabel);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id && i.variantLabel === variantLabel ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1, variantLabel }];
    });
    setIsOpen(true);
  }, []);

  const removeItem = useCallback((productId: string, variantLabel?: string) => {
    setItems((prev) => prev.filter((i) => !(i.product.id === productId && i.variantLabel === variantLabel)));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number, variantLabel?: string) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => !(i.product.id === productId && i.variantLabel === variantLabel)));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.product.id === productId && i.variantLabel === variantLabel ? { ...i, quantity } : i))
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, isOpen, setIsOpen, addItem, removeItem, updateQuantity, clearCart, totalItems, totalPrice }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
