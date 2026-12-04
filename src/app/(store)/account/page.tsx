// src/app/(store)/account/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CircleCheck,
  Clock,
  Heart,
  LifeBuoy,
  MapPin,
  Package,
  Pencil,
  ShoppingBag,
  ShoppingCart,
  Truck,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  formatDate,
  formatLKR,
  formatOrderId,
  profileCompletion,
  type CustomerOrder,
} from "@/lib/account";
import {
  Alert,
  ButtonLink,
  EmptyState,
  GlassCard,
  PageHeader,
  PageSkeleton,
  QuickAction,
  StatusBadge,
} from "@/components/account/DashboardUI";

interface StatCard {
  label: string;
  value: number;
  href: string;
  icon: LucideIcon;
  hint: string;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function OrderPreview({ order }: { order: CustomerOrder }) {
  const preview = order.items.slice(0, 2);
  const remaining = Math.max(0, order.items.length - preview.length);

  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-3">
        {preview.map((item) => (
          <div
            key={item._id}
            className="relative h-11 w-11 overflow-hidden rounded-xl border-2 border-white bg-gray-50"
          >
            {item.image ? (
              <Image src={item.image} alt={item.name} fill unoptimized className="object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-gray-300">
                <Package className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-gray-900">
          {order.items[0]?.name || "Order items"}
        </p>
        <p className="truncate text-[11px] text-gray-400">
          {remaining > 0
            ? `+${remaining} more item${remaining > 1 ? "s" : ""}`
            : `${order.items.length} item${order.items.length === 1 ? "" : "s"}`}
        </p>
      </div>
    </div>
  );
}

export default function AccountOverviewPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadOrders = async () => {
      try {
        const response = await fetch("/api/user/orders", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load orders");
        const data = await response.json();
        if (!cancelled) setOrders(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setError("We could not load your order summary. Please refresh the page.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    return {
      total: orders.length,
      pending: orders.filter((order) => order.status === "Pending").length,
      processing: orders.filter((order) => order.status === "Processing").length,
      delivered: orders.filter((order) => order.status === "Delivered").length,
    };
  }, [orders]);

  const recentOrders = orders.slice(0, 3);
  const completion = profileCompletion(user);
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  const statCards: StatCard[] = [
    {
      label: "Total Orders",
      value: stats.total,
      href: "/account/orders",
      icon: ShoppingBag,
      hint: "All orders placed",
    },
    {
      label: "Pending",
      value: stats.pending,
      href: "/account/orders?status=Pending",
      icon: Clock,
      hint: "Awaiting confirmation",
    },
    {
      label: "Processing",
      value: stats.processing,
      href: "/account/orders?status=Processing",
      icon: Package,
      hint: "Being prepared",
    },
    {
      label: "Delivered",
      value: stats.delivered,
      href: "/account/orders?status=Delivered",
      icon: CircleCheck,
      hint: "Completed orders",
    },
  ];

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`${greeting()}, ${firstName}`}
        description="A quick look at your orders, saved details and everything you need to manage your account."
        actions={
          <ButtonLink href="/products" variant="primary">
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            Browse products
          </ButtonLink>
        }
      />

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <GlassCard className="overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-center gap-4">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-black text-lg font-black text-white">
                {user?.image ? (
                  <Image
                    src={user.image}
                    alt={user.name}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <span>{(user?.name || "?").slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-black text-gray-950">{user?.name}</p>
                <p className="truncate text-xs text-gray-500">{user?.email}</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-black transition-all"
                      style={{ width: `${completion}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500">
                    {completion}% complete
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/account/profile" variant="secondary">
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit profile
              </ButtonLink>
              <ButtonLink href="/account/addresses" variant="secondary">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Addresses
              </ButtonLink>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-5 sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
            Quick actions
          </p>
          <div className="mt-3 grid gap-2">
            <QuickAction
              href="/products"
              icon={<ShoppingCart className="h-4 w-4" aria-hidden="true" />}
              label="Browse Products"
              description="Explore the latest collection"
            />
            <QuickAction
              href="/account/orders"
              icon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}
              label="View Orders"
              description="Track and review purchases"
            />
            <QuickAction
              href="/account/support"
              icon={<LifeBuoy className="h-4 w-4" aria-hidden="true" />}
              label="Contact Support"
              description="Chat with us on WhatsApp"
            />
          </div>
        </GlassCard>
      </div>

      {completion < 100 && (
        <Alert variant="info">
          <span className="font-bold text-gray-900">Complete your account setup.</span>{" "}
          Add your phone number and delivery address so checkout fills in automatically.
          <Link
            href={completion < 84 ? "/account/addresses" : "/account/profile"}
            className="ml-1 inline-flex items-center gap-1 font-black underline underline-offset-2"
          >
            Finish setup <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </Alert>
      )}

      <section aria-labelledby="order-stats-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="order-stats-title" className="text-sm font-black text-gray-950">
            Order statistics
          </h2>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 transition hover:text-black"
          >
            View all <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-black/20 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/5 bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-black" aria-hidden="true" />
                </div>
                <p className="mt-4 text-2xl font-black tracking-tight text-gray-950">
                  {card.value}
                </p>
                <p className="text-[11px] font-bold text-gray-700">{card.label}</p>
                <p className="mt-0.5 hidden text-[10px] text-gray-400 sm:block">{card.hint}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="recent-orders-title">
        <GlassCard className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-black/5 px-5 py-4 sm:px-6">
            <div>
              <h2 id="recent-orders-title" className="text-sm font-black text-gray-950">
                Recent orders
              </h2>
              <p className="mt-0.5 text-[11px] text-gray-400">
                Your latest purchases and their current status.
              </p>
            </div>
            <ButtonLink href="/account/orders" variant="ghost" className="shrink-0">
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-5 sm:p-6">
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
                title="No orders yet"
                description="When you place your first order, it will appear here with live delivery updates."
                action={
                  <ButtonLink href="/products">
                    Start shopping
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </ButtonLink>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-black/5">
              {recentOrders.map((order) => (
                <div
                  key={order._id}
                  className="flex flex-col gap-3 px-5 py-4 transition hover:bg-gray-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <OrderPreview order={order} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pl-0 sm:justify-end">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Order
                      </p>
                      <p className="font-mono text-xs font-bold text-gray-900">
                        {formatOrderId(order._id)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Date
                      </p>
                      <p className="text-xs font-semibold text-gray-700">
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Total
                      </p>
                      <p className="text-xs font-black text-gray-950">
                        {formatLKR(order.totalAmount)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                    <Link
                      href={`/account/orders?order=${order._id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      View details
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/account/track"
          className="group flex items-center gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:border-black/20 hover:bg-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-xs font-bold text-gray-900">Track an order</span>
            <span className="block text-[11px] text-gray-400">See live delivery progress</span>
          </span>
        </Link>
        <Link
          href="/account/wishlist"
          className="group flex items-center gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:border-black/20 hover:bg-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <Heart className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-xs font-bold text-gray-900">Your wishlist</span>
            <span className="block text-[11px] text-gray-400">Saved products you love</span>
          </span>
        </Link>
        <Link
          href="/account/profile"
          className="group flex items-center gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:border-black/20 hover:bg-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <User className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-xs font-bold text-gray-900">Personal details</span>
            <span className="block text-[11px] text-gray-400">Keep your profile up to date</span>
          </span>
        </Link>
      </div>

    </div>
  );
}
