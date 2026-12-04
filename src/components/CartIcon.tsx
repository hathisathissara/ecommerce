// src/components/CartIcon.tsx
"use client";

import { useCart } from "@/context/CartContext";
import { useSyncExternalStore } from "react";
import { ShoppingBag } from "lucide-react";

const subscribeToMount = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function CartIcon() {
  const { cartCount, setIsCartOpen } = useCart();
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getClientSnapshot,
    getServerSnapshot
  );

  return (
    <button
      type="button"
      onClick={() => setIsCartOpen(true)}
      aria-label={`Open cart${
        mounted && cartCount > 0
          ? `, ${cartCount} ${cartCount === 1 ? "item" : "items"}`
          : ""
      }`}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 transition-colors duration-200 hover:bg-neutral-100 hover:text-neutral-950"
    >
      <ShoppingBag size={19} strokeWidth={1.8} aria-hidden="true" />
      {mounted && cartCount > 0 && (
        <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-neutral-950 px-1 text-[8px] font-bold text-white">
          {cartCount > 99 ? "99+" : cartCount}
        </span>
      )}
    </button>
  );
}