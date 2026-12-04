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

export default function UserMenu() {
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
    return <div className="h-8 w-8 animate-pulse rounded-full bg-gray-100" />;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-1.5 rounded-full p-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50"
        title="Sign in"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="2"
          stroke="currentColor"
          className="h-5 w-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
          />
        </svg>
        <span className="hidden sm:inline">Sign In</span>
      </Link>
    );
  }

  const links = [
    { href: "/account", label: "Dashboard", icon: LayoutDashboard },
    { href: "/account/orders", label: "My Orders", icon: ShoppingBag },
    { href: "/account/wishlist", label: "Wishlist", icon: Heart },
    { href: "/account/profile", label: "Profile", icon: User },
    { href: "/account/support", label: "Support", icon: LifeBuoy },
    { href: "/account/settings", label: "Settings", icon: Settings },
  ];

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
