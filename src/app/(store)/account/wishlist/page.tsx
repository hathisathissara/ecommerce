// src/app/(store)/account/wishlist/page.tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, ShoppingCart, Trash2 } from "lucide-react";
import { useWishlist, type WishlistItem } from "@/context/WishlistContext";
import { useCart } from "@/context/CartContext";
import {
  Alert,
  ButtonLink,
  EmptyState,
  GlassCard,
  PageHeader,
  Skeleton,
} from "@/components/account/DashboardUI";
import { formatLKR } from "@/lib/account";

export default function AccountWishlistPage() {
  const { wishlistItems, loading, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const [notice, setNotice] = useState("");

  const handleMoveToCart = (item: WishlistItem) => {
    addToCart({
      _id: item._id,
      name: item.name,
      price: item.price,
      discountPrice: item.discountPrice,
      image: item.image,
    });
    toggleWishlist(item);
    setNotice(`${item.name} was moved to your cart.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Shopping"
        title="Wishlist"
        description="Products you saved for later. Move them to your cart whenever you are ready."
        actions={
          <ButtonLink href="/products" variant="primary">
            Browse products
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </ButtonLink>
        }
      />

      {notice && (
        <Alert variant="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <GlassCard key={item} className="overflow-hidden">
              <Skeleton className="aspect-square rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-9 w-full" />
              </div>
            </GlassCard>
          ))}
        </div>
      ) : wishlistItems.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" aria-hidden="true" />}
          title="Your wishlist is empty"
          description="Tap the heart on any product to save it here and easily find it again."
          action={
            <ButtonLink href="/products">
              Explore products
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="text-[11px] font-semibold text-gray-400">
            {wishlistItems.length} saved product{wishlistItems.length === 1 ? "" : "s"}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {wishlistItems.map((item) => {
              const productHref = item.slug ? `/products/${item.slug}` : "/products";
              return (
              <GlassCard key={item._id} className="group overflow-hidden">
                <div className="relative aspect-square overflow-hidden bg-gray-50">
                  <Link href={productHref} aria-label={`View ${item.name}`}>
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        unoptimized
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-gray-300">
                        <Heart className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(item)}
                    className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/5 bg-white/90 text-gray-700 shadow-sm backdrop-blur-xl transition hover:bg-black hover:text-white"
                    aria-label={`Remove ${item.name} from wishlist`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="space-y-3 p-3.5">
                  <div>
                    <Link
                      href={productHref}
                      className="line-clamp-2 text-xs font-bold text-gray-900 transition hover:text-gray-600 sm:text-sm"
                    >
                      {item.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-sm font-black text-gray-950">
                        {formatLKR(item.discountPrice || item.price)}
                      </span>
                      {item.discountPrice && (
                        <span className="text-[10px] text-gray-400 line-through">
                          {formatLKR(item.price)}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMoveToCart(item)}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-black px-3 py-2 text-[11px] font-bold text-white transition hover:bg-gray-800"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                    Move to cart
                  </button>
                </div>
              </GlassCard>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
