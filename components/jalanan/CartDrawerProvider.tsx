"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useCart } from "@/hooks/useCart";
import {
  addProductToCart,
  friendlyCartError,
  getCart,
  getCartItemAvailableStock,
  removeCartItem,
  updateCartItemQuantity,
} from "@/lib/cart";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import type { CartItemWithProduct, ProductSize } from "@/types/database";
import CartDrawer from "./CartDrawer";

export type CartDrawerStatus = "loading" | "guest" | "ready";

interface CartDrawerContextValue {
  isOpen: boolean;
  status: CartDrawerStatus;
  items: CartItemWithProduct[];
  busyItemId: string | null;
  error: string | null;
  openCart: () => void;
  closeCart: () => void;
  /** Resolves to an error message, or null once the item is in the cart. */
  addItem: (productId: string, size: ProductSize | null) => Promise<string | null>;
  /** Like addItem, but continues to the checkout. */
  buyNow: (productId: string, size: ProductSize | null) => Promise<string | null>;
  changeQuantity: (item: CartItemWithProduct, quantity: number) => Promise<void>;
  removeItem: (item: CartItemWithProduct) => Promise<void>;
}

const CartDrawerContext = createContext<CartDrawerContextValue | null>(null);

export function useCartDrawer(): CartDrawerContextValue {
  const context = useContext(CartDrawerContext);
  if (!context) {
    throw new Error("useCartDrawer must be used within CartDrawerProvider.");
  }
  return context;
}

function toFriendlyError(error: unknown): string {
  return friendlyCartError(error instanceof Error ? error.message : "");
}

/** Shows the existing Supabase cart as a paper receipt over the page. */
export default function CartDrawerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { itemCount, refreshCart } = useCart();
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<CartDrawerStatus>("loading");
  const [items, setItems] = useState<CartItemWithProduct[]>([]);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastStartedLoad = useRef(0);
  const lastAppliedLoad = useRef(0);

  const loadCart = useCallback(async () => {
    const loadId = ++lastStartedLoad.current;
    // Loads can overlap. A slow one must not replace a newer result.
    const claimResult = () => {
      if (loadId < lastAppliedLoad.current) return false;
      lastAppliedLoad.current = loadId;
      return true;
    };
    try {
      const supabase = createCustomerBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        if (!claimResult()) return;
        setItems([]);
        setStatus("guest");
        return;
      }
      const cart = await getCart(supabase);
      if (!claimResult()) return;
      setItems(cart?.items ?? []);
      setStatus("ready");
    } catch (loadError) {
      if (!claimResult()) return;
      setError(toFriendlyError(loadError));
      setStatus("ready");
    }
  }, []);

  // The count changes on sign-in, sign-out and edits made in another tab.
  useEffect(() => {
    void loadCart();
  }, [itemCount, loadCart]);

  const openCart = useCallback(() => {
    setError(null);
    setIsOpen(true);
    void loadCart();
  }, [loadCart]);

  const closeCart = useCallback(() => setIsOpen(false), []);

  const putInCart = useCallback(
    async (productId: string, size: ProductSize | null, onAdded: () => void) => {
      try {
        const supabase = createCustomerBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push(`/login?next=${encodeURIComponent(pathname)}`);
          return null;
        }
        await addProductToCart(productId, 1, size, supabase);
      } catch (addError) {
        return toFriendlyError(addError);
      }
      setError(null);
      await Promise.all([refreshCart(), loadCart()]);
      onAdded();
      return null;
    },
    [loadCart, pathname, refreshCart, router]
  );

  const addItem = useCallback(
    (productId: string, size: ProductSize | null) =>
      putInCart(productId, size, () => setIsOpen(true)),
    [putInCart]
  );

  const buyNow = useCallback(
    (productId: string, size: ProductSize | null) =>
      putInCart(productId, size, () => router.push("/checkout")),
    [putInCart, router]
  );

  const editItem = useCallback(
    async (item: CartItemWithProduct, edit: () => Promise<void>) => {
      if (busyItemId) return;
      setBusyItemId(item.id);
      setError(null);
      try {
        await edit();
      } catch (editError) {
        setError(toFriendlyError(editError));
      }
      await Promise.all([refreshCart(), loadCart()]);
      setBusyItemId(null);
    },
    [busyItemId, loadCart, refreshCart]
  );

  const removeItem = useCallback(
    (item: CartItemWithProduct) => editItem(item, () => removeCartItem(item.id)),
    [editItem]
  );

  const changeQuantity = useCallback(
    async (item: CartItemWithProduct, quantity: number) => {
      if (quantity < 1) {
        await removeItem(item);
        return;
      }
      const stock = getCartItemAvailableStock(item);
      const isIncrease = quantity > item.quantity;
      if (isIncrease && quantity > stock) return;
      // The database rejects every amount above the stock, also when it is
      // lower than before. Go straight down to what is left.
      const allowed = stock > 0 ? Math.min(quantity, stock) : quantity;
      await editItem(item, () => updateCartItemQuantity(item.id, allowed));
    },
    [editItem, removeItem]
  );

  const value = useMemo(
    () => ({
      isOpen,
      status,
      items,
      busyItemId,
      error,
      openCart,
      closeCart,
      addItem,
      buyNow,
      changeQuantity,
      removeItem,
    }),
    [
      isOpen,
      status,
      items,
      busyItemId,
      error,
      openCart,
      closeCart,
      addItem,
      buyNow,
      changeQuantity,
      removeItem,
    ]
  );

  return (
    <CartDrawerContext.Provider value={value}>
      {children}
      {isOpen && <CartDrawer />}
    </CartDrawerContext.Provider>
  );
}
