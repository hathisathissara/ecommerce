// src/app/(store)/account/track/page.tsx
"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Copy,
  CreditCard,
  MapPin,
  Package,
  Truck,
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
  Skeleton,
  StatusBadge,
} from "@/components/account/DashboardUI";
import {
  HAPPY_PROGRESS,
  cancellationLabel,
  formatDate,
  formatLKR,
  formatOrderId,
  orderProgressIndex,
  type CustomerOrder,
} from "@/lib/account";
import { cn } from "@/lib/utils";

interface TrackedOrder extends CustomerOrder {
  canCancel?: boolean;
}

async function fetchTrackedOrder(targetId: string): Promise<TrackedOrder> {
  const response = await fetch("/api/orders/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderId: targetId.trim(),
      phone: "",
      requirePhoneVerification: true,
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "We could not find that order on your account.");
  }
  return data as TrackedOrder;
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get("orderId") || searchParams.get("id") || "";

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(Boolean(initialOrderId));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedOrderNumber, setCopiedOrderNumber] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const copyOrderNumber = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedOrderNumber(true);
      setNotice("Order number copied successfully.");
      window.setTimeout(() => setCopiedOrderNumber(false), 2000);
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
        if (!cancelled) setLoadingOrders(false);
      }
    };
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  const performTrack = useCallback(async (targetId: string) => {
    if (!targetId.trim()) {
      setError("Please select an order to track.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");
    setOrder(null);

    try {
      const data = await fetchTrackedOrder(targetId);
      setOrder(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load order tracking. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialOrderId) return;
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const data = await fetchTrackedOrder(initialOrderId);
        if (!cancelled) setOrder(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load order tracking. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [initialOrderId]);

  const activeOrderId = orderId || orders[0]?._id || "";
  const progressIndex = order ? orderProgressIndex(order.status) : -1;

  const selectedLabel = useMemo(() => {
    const found = orders.find((item) => item._id === (orderId || orders[0]?._id));
    return found ? `${formatOrderId(found._id)} · ${found.status}` : "Select an order";
  }, [orders, orderId]);

  if (loadingOrders) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Shopping"
        title="Track Order"
        description="Choose one of your orders to see its live status, delivery details and cancellation options."
        actions={
          <ButtonLink href="/account/orders" variant="secondary">
            View all orders
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </ButtonLink>
        }
      />

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {orders.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" aria-hidden="true" />}
          title="Nothing to track yet"
          description="Once you place an order, you can follow its delivery progress here."
          action={
            <ButtonLink href="/products">
              Browse products
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />
      ) : (
        <>
          <GlassCard className="p-4 sm:p-5">
            <label
              htmlFor="track-order-select"
              className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
            >
              Select an order
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                id="track-order-select"
                value={activeOrderId}
                onChange={(event) => setOrderId(event.target.value)}
                className="min-h-11 w-full flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-950 outline-none transition focus:border-black focus:ring-2 focus:ring-black/10"
              >
                {orders.map((item) => (
                  <option key={item._id} value={item._id}>
                    {formatOrderId(item._id)} — {item.status} — {formatLKR(item.totalAmount)}
                  </option>
                ))}
              </select>
              <PrimaryButton
                type="button"
                onClick={() => performTrack(activeOrderId)}
                disabled={loading || !activeOrderId}
                className="sm:w-auto"
              >
                {loading ? "Loading..." : "Track order"}
                {!loading && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              </PrimaryButton>
            </div>
            <p className="mt-2 text-[11px] text-gray-400">{selectedLabel}</p>
          </GlassCard>

          {loading && (
            <GlassCard className="space-y-5 p-5 sm:p-6">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-2 w-full rounded-full" />
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </div>
              <Skeleton className="h-40 rounded-2xl" />
            </GlassCard>
          )}

          {!loading && !order && !error && (
            <GlassCard className="p-6 text-center">
              <p className="text-sm font-bold text-gray-800">
                Select an order above to see its tracking timeline.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Every order is verified against your account before details are shown.
              </p>
            </GlassCard>
          )}

          {order && (
            <GlassCard className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
                    Order number
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="select-all font-mono text-lg font-black text-gray-950">
                      {formatOrderId(order._id)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyOrderNumber(formatOrderId(order._id))}
                      title="Copy order number"
                      aria-label="Copy order number"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-white text-gray-600 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      {copiedOrderNumber ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    {copiedOrderNumber && (
                      <span className="text-[10px] font-bold text-gray-500">Copied!</span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-gray-400">
                    Placed {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={order.status} />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-black/5 bg-gray-50 px-2.5 py-1 text-[10px] font-bold text-gray-600">
                    <CreditCard className="h-3 w-3" aria-hidden="true" />
                    {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer"} ·{" "}
                    {order.paymentStatus || "Pending"}
                  </span>
                </div>
              </div>

              <div className="border-b border-black/5 p-4 sm:p-6">
                {order.status === "Cancelled" ? (
                  <div className="rounded-2xl border border-black/10 bg-gray-50 p-4 text-center text-xs font-bold text-gray-800">
                    This order has been cancelled.
                    {order.cancellation?.reason && (
                      <span className="mt-1 block font-normal text-gray-500">
                        Reason: {order.cancellation.reason}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                    {HAPPY_PROGRESS.map((step, index) => {
                      const active = progressIndex >= index;
                      return (
                        <div key={step} className="min-w-0 space-y-1.5 text-center">
                          <div
                            className={cn(
                              "h-1.5 rounded-full transition-colors",
                              active ? "bg-black" : "bg-gray-100"
                            )}
                          />
                          <p
                            className={cn(
                              "truncate text-[9px] font-bold sm:text-[10px]",
                              active ? "text-gray-900" : "text-gray-400"
                            )}
                          >
                            {step}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {order.cancellation?.status === "requested" && (
                <div className="border-b border-black/5 p-4 sm:px-6">
                  <Alert variant="info">
                    Cancellation request submitted. It is awaiting review and refund processing.
                  </Alert>
                </div>
              )}
              {order.cancellation?.status === "rejected" && (
                <div className="border-b border-black/5 p-4 sm:px-6">
                  <Alert variant="info">
                    Your cancellation request was declined.
                    {order.cancellation.adminNote
                      ? ` Note: ${order.cancellation.adminNote}`
                      : ""}
                  </Alert>
                </div>
              )}

              <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
                <div className="rounded-2xl border border-black/5 bg-white p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-gray-500" aria-hidden="true" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                      Delivery information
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
                        {order.customer.postalCode ? ` ${order.customer.postalCode}` : ""}
                      </p>
                      {order.deliveryNotes && (
                        <p className="mt-2 rounded-lg bg-gray-50 p-2 text-[11px] italic text-gray-500">
                          Note: {order.deliveryNotes}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-gray-500">Delivery information unavailable.</p>
                  )}
                </div>

                <div className="rounded-2xl border border-black/5 bg-white p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <Package className="h-4 w-4 text-gray-500" aria-hidden="true" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                      Items
                    </p>
                  </div>
                  <div className="divide-y divide-black/5">
                    {order.items.map((item) => (
                      <div key={item._id} className="flex justify-between gap-3 py-1.5 text-xs">
                        <span className="min-w-0 truncate font-semibold text-gray-700">
                          {item.name} × {item.quantity}
                        </span>
                        <span className="shrink-0 font-bold text-gray-950">
                          {formatLKR((item.discountPrice || item.price) * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-black/5 bg-gray-50/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Total amount
                  </p>
                  <p className="text-lg font-black text-gray-950">
                    {formatLKR(order.totalAmount)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {order.cancellation?.status && order.cancellation.status !== "none" && (
                    <span className="text-[11px] font-semibold text-gray-500">
                      {cancellationLabel(order.cancellation.status)}
                    </span>
                  )}
                  {order.canCancel ? (
                    <button
                      type="button"
                      onClick={() => setShowCancelModal(true)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-black/15 bg-white px-4 py-2.5 text-xs font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel order
                    </button>
                  ) : (
                    <Link
                      href="/account/support"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                    >
                      Need help?
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </GlassCard>
          )}
        </>
      )}

      {showCancelModal && order && (
        <CancelOrderModal
          orderId={order._id}
          isPaidBankTransfer={
            order.paymentMethod === "BankTransfer" && order.paymentStatus === "Completed"
          }
          onClose={() => setShowCancelModal(false)}
          onSuccess={(result) => {
            setShowCancelModal(false);
            setNotice(result.message);
            const updated = result.order as TrackedOrder;
            setOrder({
              ...order,
              ...updated,
              canCancel: false,
            });
          }}
        />
      )}
    </div>
  );
}

export default function AccountTrackOrderPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TrackOrderContent />
    </Suspense>
  );
}
