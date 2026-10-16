"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useMemo,
  useState,
  useEffect,
} from "react";
import { CartItem, Product } from "../types";

type CartContextValue = {
  items: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    selectedSize?: string,
    selectedColor?: string,
    variantId?: string,
  ) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("@lojadoconde:cart") || "[]",
      );
      if (Array.isArray(saved))
        setItems(
          saved.filter(
            (i) =>
              i?.product?.id && Number.isInteger(i.quantity) && i.quantity > 0,
          ),
        );
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) {
      try {
        localStorage.setItem("@lojadoconde:cart", JSON.stringify(items));
      } catch {}
    }
  }, [items, loaded]);
  const addToCart = (
    product: Product,
    quantity = 1,
    selectedSize?: string,
    selectedColor?: string,
    variantId?: string,
  ) => {
    const id = `${product.id}-${variantId || `${selectedSize || ""}-${selectedColor || ""}`}`;
    setItems((current) => {
      const existing = current.find((item) => item.id === id);
      if (existing) {
        return current.map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [
        ...current,
        { id, product, quantity, selectedSize, selectedColor, variantId },
      ];
    });
  };

  const removeFromCart = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (!Number.isInteger(quantity)) return;
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  const value = useMemo<CartContextValue>(() => {
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = items.reduce((sum, item) => {
      const price =
        (item.product.variants?.find((v) => v.ID === item.variantId)
          ?.PriceCents ??
          (item.product.promotionalPrice ?? item.product.price) * 100) / 100;
      return sum + price * item.quantity;
    }, 0);
    return {
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart: () => setItems([]),
      totalItems,
      totalPrice,
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart precisa ser usado dentro de CartProvider");
  }
  return context;
}
