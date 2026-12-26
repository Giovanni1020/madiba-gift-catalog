import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  Product,
  ProductVariant,
  BuqueExtras,
  extrasTotal,
  basePrice,
} from "../data/products";
import { pushOverlayOnce, popOverlayOr } from "../overlayHistory";
import { useHoje } from "./HojeContext";
import { track } from "../lib/analytics/metaPixel";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CartItem {
  product: Product;
  quantity: number;
  variant?: ProductVariant; // only present when the product has variants (ADR-0005)
  extras?: BuqueExtras;   // only present for buquês
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  totalPrice: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  // For regular products (arranjos, chocolates)
  addItem: (product: Product) => void;
  // For buquês — always adds as a new line (each buquê+variante+extras combo is its own entry)
  addBuque: (
    product: Product,
    extras: BuqueExtras,
    variant?: ProductVariant,
  ) => void;
  removeItem: (index: number) => void;
  updateQuantity: (index: number, qty: number) => void;
  clearCart: () => void;
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const hoje = useHoje();
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => {
    pushOverlayOnce();
    setIsOpen(true);
  }, []);
  const closeCart = useCallback(() => {
    popOverlayOr(() => setIsOpen(false)); // → popstate → setIsOpen(false)
  }, []);

  // "Voltar" do celular (popstate) fecha o drawer em vez de sair do site.
  useEffect(() => {
    const onPop = () => setIsOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const addItem = useCallback((product: Product) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id && !i.extras);
      if (idx !== -1) {
        return prev.map((i, n) => n === idx ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { product, quantity: 1 }];
    });
    track("AddToCart", {
      content_ids: [product.id],
      content_name: product.name,
      content_type: "product",
      content_category: product.category,
      value: basePrice(product, null, hoje) / 100,
      currency: "BRL",
    });
    pushOverlayOnce();
    setIsOpen(true);
  }, [hoje]);

  const addBuque = useCallback(
    (product: Product, extras: BuqueExtras, variant?: ProductVariant) => {
      setItems((prev) => [...prev, { product, quantity: 1, variant, extras }]);
      track("AddToCart", {
        content_ids: [product.id],
        content_name: product.name,
        content_type: "product",
        content_category: product.category,
        value: (basePrice(product, variant, hoje) + extrasTotal(extras, product)) / 100,
        currency: "BRL",
      });
      pushOverlayOnce();
      setIsOpen(true);
    },
    [hoje],
  );

  const removeItem = useCallback((index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const updateQuantity = useCallback((index: number, qty: number) => {
    if (qty <= 0) {
      setItems((prev) => prev.filter((_, i) => i !== index));
    } else {
      setItems((prev) =>
        prev.map((item, i) => i === index ? { ...item, quantity: qty } : item)
      );
    }
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => {
    const base = basePrice(i.product, i.variant, hoje) * i.quantity;
    const extra = i.extras ? extrasTotal(i.extras, i.product) * i.quantity : 0;
    return sum + base + extra;
  }, 0);

  return (
    <CartContext.Provider value={{
      items, totalCount, totalPrice,
      isOpen, openCart, closeCart,
      addItem, addBuque, removeItem, updateQuantity, clearCart,
    }}>
      {children}
    </CartContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
