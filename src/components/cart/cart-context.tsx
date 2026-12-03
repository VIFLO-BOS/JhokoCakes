"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { MeSummary } from "@/app/api/me/summary/route";

/**
 * The visitor's header state, shared by the navigation, the cart drawer and every
 * add-to-cart button. Public pages are served from cache, so this is fetched in the browser
 * after the page loads; nothing here is trusted for pricing.
 */

type CartContextValue = {
  /** Units in the cart. Null until the first response arrives. */
  count: number | null;
  /** Sets the count from a server response after a cart change. */
  setCount: (count: number) => void;
  user: MeSummary["user"];
  unreadNotifications: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Re-reads the header state from the server. */
  refresh: () => Promise<void>;
  /** Increases whenever the cart changes, so the drawer knows to reload. */
  revision: number;
  touch: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [summary, setSummary] = useState<MeSummary | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/me/summary", { cache: "no-store", credentials: "same-origin" });
      if (response.ok) setSummary((await response.json()) as MeSummary);
    } catch {
      // Offline or interrupted: the header keeps its last known state.
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<CartContextValue>(
    () => ({
      count: summary ? summary.cartCount : null,
      setCount: (count) => {
        setSummary((current) => ({ user: current?.user ?? null, unreadNotifications: current?.unreadNotifications ?? 0, cartCount: count }));
        setRevision((current) => current + 1);
      },
      user: summary?.user ?? null,
      unreadNotifications: summary?.unreadNotifications ?? 0,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      refresh,
      revision,
      touch: () => setRevision((current) => current + 1),
    }),
    [summary, isOpen, refresh, revision],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside <CartProvider>");
  return value;
}
