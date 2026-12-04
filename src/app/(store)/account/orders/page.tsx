// src/app/(store)/account/orders/page.tsx
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  Check,
  CircleAlert,
  Copy,
  CreditCard,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import CancelOrderModal from "@/components/CancelOrderModal";
import {
  Alert,
  ButtonLink,
  EmptyState,
  GlassCard,
  PageHeader,
  PageSkeleton,
  PrimaryButton,
  StatusBadge,
} from "@/components/account/DashboardUI";
import {
  HAPPY_PROGRESS,
  ORDER_FILTERS,
  cancellationLabel,
  formatDate,
  formatLKR,
  formatOrderId,
  isOrderCancellable,
  orderProgressIndex,
  type CustomerOrder,
  type OrderFilter,
} from "@/lib/account";
import { cn } from "@/lib/utils";

function OrdersContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");
  const initialOrder = searchParams.get("order") || "";

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderFilter>(
    initialStatus && (ORDER_FILTERS as readonly string[]).includes(initialStatus)
      ? (initialStatus as OrderFilter)
      : "All"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState(initialOrder);
  const [cancelTarget, setCancelTarget] = useState<CustomerOrder | null>(null);
  const [notice, setNotice] = useState("");
  const [copiedOrderId, setCopiedOrderId] = useState("");

  const copyOrderNumber = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(formatOrderId(orderId));
      setCopiedOrderId(orderId);
      setNotice("Order number copied successfully.");
      window.setTimeout(() => setCopiedOrderId(""), 2000);
    } catch {
      setError("Could not copy the order number. Please select it manually.");
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadOrders = async () => {
      try {
        const response = await fetch("/api/user/orders", { cache: "no-store" });
        if (!response.ok) throw new Error("Failed to load orders");
        const data = await response.json();
        if (!cancelled) setOrders(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setError("We could not load your orders. Please refresh the page.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (loading || !expandedId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`order-${expandedId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loading, expandedId]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: orders.length };
    for (const order of orders) {
      map[order.status] = (map[order.status] || 0) + 1;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "All" && order.status !== statusFilter) return false;
      if (!query) return true;
      return (
        order._id.toLowerCase().includes(query) ||
        order._id.slice(-8).toLowerCase().includes(query) ||
        order.items.some((item) => item.name.toLowerCase().includes(query))
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const resetFilters = () => {
    setStatusFilter("All");
    setSearchQuery("");
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Shopping"
        title="My Orders"
        description="Search, track and review every order. Cancel eligible orders before they are shipped."
        actions={
          <ButtonLink href="/products" variant="primary">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            Continue shopping
          </ButtonLink>
        }
      />

      {notice && (
        <Alert variant="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      <GlassCard className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by order number or product name"
              className="min-h-11 w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-10 text-sm text-gray-950 outline-none transition placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10"
              aria-label="Search orders"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-black"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="text-[11px] font-semibold text-gray-400 lg:shrink-0">
            {filteredOrders.length} of {orders.length} orders
          </p>
        </div>

        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {ORDER_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                aria-pressed={active}
                className={cn(
                  "min-h-9 shrink-0 rounded-full px-3.5 py-2 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-black/20",
                  active
                    ? "bg-black text-white"
                    : "border border-black/5 bg-gray-100/80 text-gray-600 hover:bg-gray-200"
                )}
              >
                {status} ({counts[status] || 0})
              </button>
            );
          })}
        </div>
      </GlassCard>

      {orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
          title="You haven't placed an order yet"
          description="Your order history will appear here. Browse our collection to find something you love."
          action={
            <ButtonLink href="/products">
              Start shopping
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" aria-hidden="true" />}
          title="No matching orders"
          description={
            searchQuery.trim()
              ? `We couldn't find an order matching "${searchQuery.trim()}".`
              : `You don't have any ${statusFilter.toLowerCase()} orders right now.`
          }
          action={
            <PrimaryButton onClick={resetFilters} className="bg-gray-900">
              Reset filters
            </PrimaryButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const expanded = expandedId === order._id;
            const progressIndex = orderProgressIndex(order.status);
            const cancellable = isOrderCancellable(order);
            const cancelState = order.cancellation?.status || "none";

            return (
              <GlassCard
                key={order._id}
                id={`order-${order._id}`}
                className="scroll-mt-24 overflow-hidden"
              >
                <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
                        Order
                      </span>
                      <span className="select-all rounded-lg border border-black/5 bg-gray-50 px-2 py-0.5 font-mono text-[11px] font-bold text-gray-900">
                        {formatOrderId(order._id)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyOrderNumber(order._id)}
                        title="Copy order number"
                        aria-label={`Copy order number ${formatOrderId(order._id)}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/5 bg-white text-gray-500 transition hover:border-black hover:bg-black hover:text-white"
                      >
                        {copiedOrderId === order._id ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-gray-400">
                      Placed {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/account/track?orderId=${order._id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      Track
                    </Link>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? "" : order._id)}
                      aria-expanded={expanded}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      {expanded ? "Hide details" : "View details"}
                      <ChevronDown
                        className={cn("h-3.5 w-3.5 transition", expanded && "rotate-180")}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {order.status !== "Cancelled" && (
                  <div className="border-b border-black/5 px-4 py-4 sm:px-5">
                    <div className="grid grid-cols-5 gap-1.5 text-[9px] font-bold sm:gap-2 sm:text-[10px]">
                      {HAPPY_PROGRESS.map((step, index) => {
                        const active = progressIndex >= index;
                        return (
                          <div key={step} className="min-w-0 space-y-1.5">
                            <div
                              className={cn(
                                "h-1.5 rounded-full transition-colors",
                                active ? "bg-black" : "bg-gray-100"
                              )}
                            />
                            <p
                              className={cn(
                                "truncate",
                                active ? "text-gray-900" : "text-gray-400"
                              )}
                            >
                              {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="divide-y divide-black/5 px-4 sm:px-5">
                  {order.items.map((item) => (
                    <div key={item._id} className="flex items-center gap-3 py-3.5">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-black/5 bg-gray-50">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-gray-300">
                            <Package className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-gray-900">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-gray-400">
                          Qty {item.quantity} × {formatLKR(item.price)}
                        </p>
                        {item.description && (
                          <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-gray-500">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-black text-gray-950">
                        {formatLKR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-3 border-t border-black/5 bg-gray-50/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-black/5 bg-white px-2.5 py-1.5 font-semibold text-gray-600">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer"}
                    </span>
                    <span className="rounded-lg border border-black/5 bg-white px-2.5 py-1.5 font-semibold text-gray-600">
                      Payment: {order.paymentStatus || "Pending"}
                    </span>
                    {cancelState !== "none" && (
                      <span className="rounded-lg border border-black/5 bg-white px-2.5 py-1.5 font-semibold text-gray-600">
                        {cancellationLabel(cancelState)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {cancellable && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(order)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-black/15 bg-white px-3 py-2 text-[11px] font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                      >
                        <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel order
                      </button>
                    )}
                    <span className="text-base font-black text-gray-950">
                      {formatLKR(order.totalAmount)}
                    </span>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-black/5 bg-white/60 p-4 sm:p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-black/5 bg-white p-4">
                        <div className="mb-2 flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-gray-500" aria-hidden="true" />
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                            Delivery address
                          </p>
                        </div>
                        {order.customer ? (
                          <>
                            <p className="text-sm font-bold text-gray-900">
                              {order.customer.name} · {order.customer.phone}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-gray-500">
                              {order.customer.address}
                              {order.customer.city ? `, ${order.customer.city}` : ""}
                              {order.customer.postalCode
                                ? ` ${order.customer.postalCode}`
                                : ""}
                            </p>
                            {order.deliveryNotes && (
                              <p className="mt-2 rounded-lg bg-gray-50 p-2 text-[11px] italic text-gray-500">
                                Note: {order.deliveryNotes}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-xs text-gray-500">
                            Delivery details are not available for this order.
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border border-black/5 bg-white p-4">
                        <div className="mb-2 flex items-center gap-2">
                          <Package className="h-4 w-4 text-gray-500" aria-hidden="true" />
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                            Order summary
                          </p>
                        </div>
                        <dl className="space-y-1.5 text-xs">
                          <div className="flex justify-between gap-3">
                            <dt className="text-gray-500">Items</dt>
                            <dd className="font-semibold text-gray-900">
                              {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-gray-500">Payment</dt>
                            <dd className="font-semibold text-gray-900">
                              {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-gray-500">Payment status</dt>
                            <dd className="font-semibold text-gray-900">
                              {order.paymentStatus || "Pending"}
                            </dd>
                          </div>
                          {order.couponCode && (
                            <div className="flex justify-between gap-3">
                              <dt className="text-gray-500">Coupon</dt>
                              <dd className="font-semibold text-gray-900">{order.couponCode}</dd>
                            </div>
                          )}
                          <div className="flex justify-between gap-3 border-t border-black/5 pt-1.5">
                            <dt className="font-bold text-gray-900">Total</dt>
                            <dd className="font-black text-gray-950">
                              {formatLKR(order.totalAmount)}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    {cancelState !== "none" && (
                      <div className="mt-4 rounded-2xl border border-black/5 bg-gray-50 p-4 text-xs text-gray-600">
                        <p className="font-bold text-gray-900">
                          Cancellation: {cancellationLabel(cancelState)}
                        </p>
                        {order.cancellation?.reason && (
                          <p className="mt-1">Reason: {order.cancellation.reason}</p>
                        )}
                        {order.cancellation?.adminNote && (
                          <p className="mt-1">Note: {order.cancellation.adminNote}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {cancelTarget && (
        <CancelOrderModal
          orderId={cancelTarget._id}
          isPaidBankTransfer={
            cancelTarget.paymentMethod === "BankTransfer" &&
            cancelTarget.paymentStatus === "Completed"
          }
          onClose={() => setCancelTarget(null)}
          onSuccess={(result) => {
            setCancelTarget(null);
            setNotice(result.message);
            const updated = result.order as CustomerOrder;
            setOrders((previous) =>
              previous.map((order) =>
                order._id === updated._id ? { ...order, ...updated } : order
              )
            );
          }}
        />
      )}
    </div>
  );
}

export default function AccountOrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}
