// src/context/WishlistContext.tsx
"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";

export interface WishlistItem {
  _id: string;
  name: string;
  price: number;
  discountPrice?: number;
  image: string;
  slug?: string;
}

interface ApiProduct {
  _id: string;
  name: string;
  price: number;
  discountPrice?: number;
  images?: string[];
  image?: string;
  slug?: string;
}

interface WishlistContextType {
  wishlistItems: WishlistItem[];
  loading: boolean;
  toggleWishlist: (item: WishlistItem) => Promise<void>;
  refreshWishlist: () => Promise<void>;
  isInWishlist: (id: string) => boolean;
  wishlistCount: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

function mapProductsToWishlistItems(products: ApiProduct[]): WishlistItem[] {
  return products.map((p) => ({
    _id: p._id,
    name: p.name,
    price: p.price,
    discountPrice: p.discountPrice,
    image: p.images?.[0] || p.image || "",
    slug: p.slug,
  }));
}

async function fetchWishlistItems(): Promise<WishlistItem[]> {
  const res = await fetch("/api/user/wishlist", { cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return mapProductsToWishlistItems(data.wishlist || []);
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistItems([]);
      return;
    }

    setLoading(true);
    try {
      setWishlistItems(await fetchWishlistItems());
    } catch (err) {
      console.error("Failed to fetch wishlist", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    const loadWishlist = async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!user) {
        setWishlistItems([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const items = await fetchWishlistItems();
        if (!cancelled) setWishlistItems(items);
      } catch (err) {
        if (!cancelled) console.error("Failed to fetch wishlist", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadWishlist();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  const toggleWishlist = async (item: WishlistItem) => {
    if (!user) {
      window.location.href = "/login";
      return;
    }

    // Optimistic update
    setWishlistItems((prev) => {
      const exists = prev.some((i) => i._id === item._id);
      if (exists) {
        return prev.filter((i) => i._id !== item._id);
      }
      return [item, ...prev];
    });

    try {
      const res = await fetch("/api/user/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: item._id }),
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistItems(mapProductsToWishlistItems(data.wishlist || []));
      }
    } catch (err) {
      console.error("Failed to update wishlist", err);
      await refreshWishlist();
    }
  };

  const isInWishlist = (id: string) => wishlistItems.some((i) => i._id === id);

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        loading,
        toggleWishlist,
        refreshWishlist,
        isInWishlist,
        wishlistCount: wishlistItems.length,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within WishlistProvider");
  return context;
}
