// src/components/UserMenu.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Settings,
  ShoppingBag,
  User,
} from "lucide-react";

export default function UserMenu({
  variant = "desktop",
  onNavigate,
}: {
  variant?: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (loading) {
    if (variant === "mobile") {
      return <div className="h-10 animate-pulse rounded-xl bg-neutral-100" />;
    }
    return <div className="h-8 w-8 animate-pulse rounded-full bg-gray-100" />;
  }

  const links = [
    { href: "/account", label: "Dashboard", icon: LayoutDashboard },
    { href: "/account/orders", label: "My Orders", icon: ShoppingBag },
    { href: "/account/wishlist", label: "Wishlist", icon: Heart },
    { href: "/account/profile", label: "Profile", icon: User },
    { href: "/account/support", label: "Support", icon: LifeBuoy },
    { href: "/account/settings", label: "Settings", icon: Settings },
  ];

  if (!user) {
    if (variant === "mobile") {
      return (
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/login"
            onClick={onNavigate}
            className="flex min-h-11 items-center justify-center rounded-xl bg-neutral-950 px-3 text-[11px] font-bold text-white transition hover:bg-neutral-700"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            onClick={onNavigate}
            className="flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 px-3 text-[11px] font-bold text-neutral-700 transition hover:bg-neutral-50"
          >
            Create account
          </Link>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1">
        <Link
          href="/login"
          className="flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50"
          title="Sign in"
        >
          <User size={18} strokeWidth={1.8} aria-hidden="true" />
          <span className="hidden sm:inline">Sign in</span>
        </Link>
        <Link
          href="/signup"
          className="hidden min-h-9 items-center rounded-full border border-neutral-200 px-3 text-[10px] font-bold text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-950 lg:inline-flex"
        >
          Register
        </Link>
      </div>
    );
  }

  if (variant === "mobile") {
    return (
      <div className="space-y-1">
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-neutral-50 px-3 py-3">
          {user.image ? (
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full">
              <Image src={user.image} alt={user.name} fill unoptimized className="object-cover" />
            </div>
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">
              {user.name[0]?.toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-neutral-900">{user.name}</span>
            <span className="block truncate text-[9px] text-neutral-400">{user.email}</span>
          </span>
        </div>
        {[
          { href: "/account", label: "My account", icon: LayoutDashboard },
          { href: "/account/orders", label: "My orders", icon: ShoppingBag },
          { href: "/account/profile", label: "Profile", icon: User },
          { href: "/account/support", label: "Support", icon: LifeBuoy },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
              className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
            >
              <Icon size={16} className="text-neutral-400" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={async () => {
            await logout();
            setOpen(false);
            onNavigate?.();
          }}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
        >
          <LogOut size={16} className="text-neutral-400" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-gray-100 p-1 transition hover:bg-gray-50"
      >
        {user.image ? (
          <div className="relative h-7 w-7 overflow-hidden rounded-full">
            <Image src={user.image} alt={user.name} fill unoptimized className="object-cover" />
          </div>
        ) : (
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black text-xs font-bold text-white">
            {user.name[0]?.toUpperCase()}
          </div>
        )}
        <span className="hidden max-w-[90px] truncate pr-2 text-xs font-bold sm:inline">
          {user.name}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-black/10 bg-white/95 p-2 text-xs shadow-xl backdrop-blur-xl"
        >
          <div className="border-b border-gray-100 px-3 py-2.5">
            <p className="truncate font-bold text-gray-900">{user.name}</p>
            <p className="truncate text-[10px] text-gray-400">{user.email}</p>
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-gray-500 transition hover:text-black"
            >
              Open my account
            </Link>
          </div>

          <div className="py-1">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-9 items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-black"
                  role="menuitem"
                >
                  <Icon className="h-4 w-4 text-gray-400" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="border-t border-gray-100 pt-1">
            <button
              type="button"
              onClick={async () => {
                await logout();
                setOpen(false);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-black"
              role="menuitem"
            >
              <LogOut className="h-4 w-4 text-gray-400" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
