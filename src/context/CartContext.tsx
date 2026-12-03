// src/context/CartContext.tsx
"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { useAuth } from "@/context/AuthContext";

interface CartItem {
  _id: string;
  name: string;
  price: number;
  discountPrice?: number;
  image: string;
  quantity: number;
  description?: string;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, qty: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function loadGuestCartFromStorage(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("cart");
    return saved ? JSON.parse(saved) : [];
  } catch {
    localStorage.removeItem("cart");
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [cartItems, setCartItems] = useState<CartItem[]>(loadGuestCartFromStorage);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const prevUserIdRef = useRef<string | null>(null);
  const isSyncingRef = useRef(false);

  const syncCartToBackend = useCallback(async (items: CartItem[]) => {
    try {
      const res = await fetch("/api/user/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setCartItems(data.items);
        }
      }
    } catch (err) {
      console.error("Failed to sync cart to backend", err);
    }
  }, []);

  // Handle Auth state transitions: Guest <-> Logged-in (with Guest -> Backend merge)
  useEffect(() => {
    if (authLoading) return;

    const currentUserId = user?._id || null;
    const prevUserId = prevUserIdRef.current;

    if (currentUserId && currentUserId !== prevUserId) {
      prevUserIdRef.current = currentUserId;
      isSyncingRef.current = true;

      const mergeOrFetch = async () => {
        try {
          const guestItems = loadGuestCartFromStorage();
          if (guestItems.length > 0) {
            const res = await fetch("/api/user/cart", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ items: guestItems }),
            });
            if (res.ok) {
              const data = await res.json();
              setCartItems(Array.isArray(data.items) ? data.items : []);
              localStorage.removeItem("cart");
            }
          } else {
            const res = await fetch("/api/user/cart", { cache: "no-store" });
            if (res.ok) {
              const data = await res.json();
              setCartItems(Array.isArray(data.items) ? data.items : []);
            }
          }
        } catch (err) {
          console.error("Cart sync on login failed", err);
        } finally {
          isSyncingRef.current = false;
        }
      };

      mergeOrFetch();
    } else if (!currentUserId && prevUserId) {
      // User logged out: reset cart state cleanly
      prevUserIdRef.current = null;
      localStorage.removeItem("cart");
      setCartItems([]);
    }
  }, [user, authLoading]);

  // Persist guest cart in localStorage ONLY when logged out
  useEffect(() => {
    if (authLoading || user || isSyncingRef.current) return;
    if (cartItems.length > 0) {
      localStorage.setItem("cart", JSON.stringify(cartItems));
    } else {
      localStorage.removeItem("cart");
    }
  }, [cartItems, user, authLoading]);

  // Sync guest cart across browser tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "cart" && !user) {
        if (e.newValue) {
          try {
            setCartItems(JSON.parse(e.newValue));
          } catch {
            // ignore malformed data
          }
        } else {
          setCartItems([]);
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [user]);

  const addToCart = (item: Omit<CartItem, "quantity">, quantity = 1) => {
    const safeQty = Math.max(1, Math.floor(quantity));
    setCartItems((prevItems) => {
      const existingItem = prevItems.find((i) => i._id === item._id);
      const nextItems = existingItem
        ? prevItems.map((i) =>
            i._id === item._id ? { ...i, quantity: i.quantity + safeQty } : i
          )
        : [...prevItems, { ...item, quantity: safeQty }];

      if (user) {
        syncCartToBackend(nextItems);
      }
      return nextItems;
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) => {
    setCartItems((prev) => {
      const nextItems = prev.filter((i) => i._id !== id);
      if (user) {
        syncCartToBackend(nextItems);
      }
      return nextItems;
    });
  };

  const updateQuantity = (id: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(id);
      return;
    }
    setCartItems((prev) => {
      const nextItems = prev.map((i) => (i._id === id ? { ...i, quantity: qty } : i));
      if (user) {
        syncCartToBackend(nextItems);
      }
      return nextItems;
    });
  };

  const clearCart = () => {
    setCartItems([]);
    if (user) {
      fetch("/api/user/cart", { method: "DELETE" }).catch(() => {});
    } else if (typeof window !== "undefined") {
      localStorage.removeItem("cart");
    }
  };

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cartItems.reduce(
    (acc, item) => acc + (item.discountPrice || item.price) * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartTotal,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}
