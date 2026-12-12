"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { trackAnalyticsEvent } from "@/lib/analytics";
import { allProducts } from "@/lib/catalog";
import {
  addCartItem,
  type CartEntry,
  mergeCartEntries,
  orderLinkParam,
  parseOrderLink,
  removeCartItem,
  sanitizeCart,
  setCartQuantity,
  summarizeCart,
} from "@/lib/order-cart";

const storageKey = "city-fashion-order-cart-v1";

export type OrderCartContextValue = {
  entries: CartEntry[];
  summary: ReturnType<typeof summarizeCart>;
  isLoaded: boolean;
  add(productSlug: string): void;
  setQuantity(productSlug: string, quantity: number): void;
  remove(productSlug: string): void;
  clear(): void;
  has(productSlug: string): boolean;
};

const OrderCartContext = createContext<OrderCartContextValue | null>(null);

function readStoredCart() {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? sanitizeCart(JSON.parse(stored)) : [];
  } catch {
    return [];
  }
}

/**
 * Styles from an order link (`?styles=3505:12,4100`). The part is then taken off the address,
 * so a reload or a shared screenshot does not add them again. The campaign code stays.
 */
function readOrderLink() {
  try {
    const url = new URL(window.location.href);
    const value = url.searchParams.get(orderLinkParam);
    if (value === null) return [];
    url.searchParams.delete(orderLinkParam);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    return parseOrderLink(value, allProducts);
  } catch {
    return [];
  }
}

export function OrderCartProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;
    let storedEntries = readStoredCart();
    const linked = readOrderLink();

    if (linked.length > 0) {
      storedEntries = mergeCartEntries(storedEntries, linked);
      try {
        localStorage.setItem(storageKey, JSON.stringify(storedEntries));
      } catch {
        // The cart still shows; it just will not survive a reload.
      }
      for (const entry of linked) {
        const product = allProducts.find((item) => item.slug === entry.productSlug);
        trackAnalyticsEvent("add_to_order", { item_id: product?.id, via: "order_link" });
      }
    }

    queueMicrotask(() => {
      if (!isActive) return;
      setEntries(storedEntries);
      setIsLoaded(true);
    });

    return () => {
      isActive = false;
    };
  }, []);

  function updateEntries(update: (current: CartEntry[]) => CartEntry[]) {
    setEntries((current) => {
      const next = update(current);
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }

  const summary = useMemo(() => summarizeCart(entries, allProducts), [entries]);
  const value: OrderCartContextValue = {
    entries,
    summary,
    isLoaded,
    add: (productSlug) => updateEntries((current) => addCartItem(current, productSlug)),
    setQuantity: (productSlug, quantity) =>
      updateEntries((current) => setCartQuantity(current, productSlug, quantity)),
    remove: (productSlug) =>
      updateEntries((current) => removeCartItem(current, productSlug)),
    clear: () => updateEntries(() => []),
    has: (productSlug) => entries.some((entry) => entry.productSlug === productSlug),
  };

  return <OrderCartContext.Provider value={value}>{children}</OrderCartContext.Provider>;
}

export function useOrderCart() {
  const context = useContext(OrderCartContext);
  if (!context) {
    throw new Error("useOrderCart must be used inside OrderCartProvider.");
  }

  return context;
}
