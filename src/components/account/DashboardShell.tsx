// src/components/account/DashboardShell.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronRight,
  Heart,
  House,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Truck,
  User,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  external?: boolean;
  anchor?: string;
};

type NavSection = { label: string; items: NavItem[] };

const NAV_SECTIONS: NavSection[] = [
  {
    label: "Overview",
    items: [{ href: "/account", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "My Shopping",
    items: [
      { href: "/account/orders", label: "My Orders", icon: ShoppingBag },
      { href: "/account/track", label: "Track Order", icon: Truck },
      { href: "/account/wishlist", label: "Wishlist", icon: Heart },
    ],
  },
  {
    label: "My Account",
    items: [
      { href: "/account/profile", label: "Personal Information", icon: User },
      { href: "/account/addresses", label: "My Addresses", icon: MapPin },
      { href: "/account/settings", label: "Account Settings", icon: Settings },
    ],
  },
  {
    label: "Help & Support",
    items: [
      { href: "/account/support", label: "Customer Support", icon: LifeBuoy },
      {
        href: "/account/support",
        label: "Contact via WhatsApp",
        icon: MessageCircle,
        external: true,
        anchor: "whatsapp",
      },
      {
        href: "/account/support",
        label: "Order Cancellation",
        icon: Package,
        anchor: "cancellation",
      },
    ],
  },
];

const MOBILE_ITEMS: NavItem[] = [
  { href: "/account", label: "Home", icon: LayoutDashboard },
  { href: "/account/orders", label: "Orders", icon: ShoppingBag },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/support", label: "Support", icon: LifeBuoy },
  { href: "/account/profile", label: "Account", icon: User },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/account") return pathname === "/account";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase()).join("") || "?";
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      const next = encodeURIComponent(pathname || "/account");
      router.replace(`/login?next=${next}`);
    }
  }, [loading, user, pathname, router]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const cleaned = String(data.whatsappNumber || "").replace(/[^\d]/g, "");
        setWhatsappNumber(cleaned);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  const activeLabel = useMemo(() => {
    const all = NAV_SECTIONS.flatMap((section) => section.items);
    const match = all.find((item) => isActive(pathname, item.href));
    return match?.label || "Dashboard";
  }, [pathname]);

  const whatsappHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        "Hello, I need customer support for my account at the store."
      )}`
    : "/account/support";

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    router.replace("/");
  };

  if (loading || !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-black" />
          <p className="text-xs font-medium text-gray-400">Loading your account...</p>
        </div>
      </div>
    );
  }

  const navContent = (
    <>
      <div className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white/70 p-3 backdrop-blur-xl">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black text-sm font-black text-white">
          {user.image ? (
            <Image src={user.image} alt={user.name} fill unoptimized className="object-cover" />
          ) : (
            <span>{initials(user.name)}</span>
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-black text-gray-950">{user.name}</p>
          <p className="truncate text-[11px] text-gray-400">{user.email}</p>
        </div>
      </div>

      <nav className="mt-5 space-y-5" aria-label="Account dashboard">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-gray-400">
              {section.label}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = !item.external && isActive(pathname, item.href);
                const Icon = item.icon;
                const externalHref =
                  item.anchor === "whatsapp" ? whatsappHref : `${item.href}#${item.anchor}`;

                if (item.external || item.anchor) {
                  const isWhatsApp = item.anchor === "whatsapp";
                  if (isWhatsApp && whatsappNumber) {
                    return (
                      <a
                        key={`${item.href}-${item.label}`}
                        href={externalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setDrawerOpen(false)}
                        className="group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100/80 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
                      >
                        <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={`${item.href}-${item.label}`}
                      href={externalHref}
                      onClick={() => setDrawerOpen(false)}
                      className="group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100/80 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
                    >
                      <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10",
                      active
                        ? "bg-black text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-100/80 hover:text-black"
                    )}
                  >
                    <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                    {active && <ChevronRight className="ml-auto h-3.5 w-3.5" aria-hidden="true" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-5 space-y-1 border-t border-black/5 pt-4">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100/80 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
        >
          <House className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100/80 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
        >
          <LogOut className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 lg:px-8 lg:py-8">
      <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
        <aside className="hidden lg:block">
          <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto rounded-3xl border border-black/5 bg-white/70 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur-xl">
            {navContent}
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 bg-white/80 text-gray-900 backdrop-blur-xl transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
                aria-label="Open dashboard menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Link
                href="/"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-black/10 bg-white/80 px-3 text-xs font-bold text-gray-700 backdrop-blur-xl transition hover:bg-white hover:text-black"
                aria-label="Back to Home"
              >
                <House className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Home</span>
              </Link>
            </div>
            <div className="min-w-0 text-center">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                My Account
              </p>
              <p className="truncate text-sm font-black text-gray-950">{activeLabel}</p>
            </div>
            <Link
              href="/account/profile"
              className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black text-xs font-black text-white"
              aria-label="Open profile"
            >
              {user.image ? (
                <Image src={user.image} alt={user.name} fill unoptimized className="object-cover" />
              ) : (
                <span>{initials(user.name)}</span>
              )}
            </Link>
          </div>

          <div className="mb-5 hidden items-center justify-between gap-3 border-b border-black/5 pb-4 lg:flex">
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <Link
                href="/account"
                className="font-semibold text-gray-400 transition hover:text-black"
              >
                Account
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-gray-300" aria-hidden="true" />
              <span className="truncate font-bold text-gray-900">{activeLabel}</span>
            </nav>
            <div className="flex items-center gap-3">
              <Link
                href="/products"
                className="text-xs font-bold text-gray-500 transition hover:text-black"
              >
                Browse store
              </Link>
              <Link
                href="/"
                className="inline-flex h-9 items-center gap-2 rounded-full border border-black/10 bg-white/80 px-3.5 text-xs font-bold text-gray-800 transition hover:border-black hover:bg-black hover:text-white"
              >
                <House className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Home</span>
              </Link>
            </div>
          </div>

          <main className="min-w-0 pb-24 lg:pb-0">{children}</main>
        </div>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button
            type="button"
            aria-label="Close dashboard menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-xs overflow-y-auto border-r border-black/10 bg-white/90 p-4 shadow-2xl backdrop-blur-2xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                My Account
              </p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 bg-white text-gray-700 transition hover:bg-gray-50"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile account navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 py-1.5">
          {MOBILE_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-bold transition",
                  active ? "text-black" : "text-gray-400 hover:text-gray-700"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-9 items-center justify-center rounded-lg transition",
                    active ? "bg-black text-white" : "bg-transparent"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
