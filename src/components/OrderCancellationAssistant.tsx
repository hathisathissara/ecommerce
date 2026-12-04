// src/components/OrderCancellationAssistant.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardPaste,
  Copy,
  Loader2,
  MessageCircle,
  Package,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatLKR, formatOrderId } from "@/lib/account";
import { cn } from "@/lib/utils";

const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery takes too long",
  "Ordered the wrong product",
  "Changed my mind",
  "Other",
];

const ORDER_NOT_FOUND_MESSAGE =
  "Order not found. Please check your order number and try again.";

interface VerifiedOrderItem {
  _id: string;
  name: string;
  quantity: number;
  price: number;
  discountPrice?: number;
  image?: string;
}

interface VerifiedOrder {
  _id: string;
  orderNumber: string;
  createdAt?: string | null;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  items: VerifiedOrderItem[];
  customer?: { name?: string; phone?: string };
  cancellation?: { status?: string; reason?: string; adminNote?: string };
}

interface Eligibility {
  canCancel: boolean;
  mode: "direct" | "request" | "not_eligible";
  message: string;
}

interface VerifyResponse {
  verified: boolean;
  isGuest: boolean;
  order: VerifiedOrder;
  eligibility: Eligibility;
}

interface OrderSummary {
  _id: string;
  status: string;
  totalAmount: number;
}

export default function OrderCancellationAssistant({
  className,
}: {
  className?: string;
}) {
  const { user } = useAuth();

  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [showOrders, setShowOrders] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<VerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState("");
  const [copied, setCopied] = useState(false);

  const [reason, setReason] = useState(CANCELLATION_REASONS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user || ordersLoaded) return;

    let cancelled = false;
    const loadOrders = async () => {
      setLoadingOrders(true);
      try {
        const response = await fetch("/api/user/orders", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && Array.isArray(data)) {
          setOrders(data);
          setOrdersLoaded(true);
        }
      } catch {
        // Manual order entry remains available.
      } finally {
        if (!cancelled) setLoadingOrders(false);
      }
    };

    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [user, ordersLoaded]);

  const selectedOrderSummary = useMemo(
    () =>
      orders.find(
        (order) =>
          order._id ===
          orderNumber.trim().replace(/^#/, "").toLowerCase()
      ) ||
      orders.find(
        (order) =>
          formatOrderId(order._id).replace(/^#/, "").toLowerCase() ===
          orderNumber.trim().replace(/^#/, "").toLowerCase()
      ),
    [orders, orderNumber]
  );

  const updateOrderNumber = (value: string) => {
    setOrderNumber(value);
    setVerified(null);
    setVerifyError("");
    setSubmitError("");
    setNotice("");
  };

  const copyOrderNumber = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setVerifyError("Could not copy the order number. Please select it manually.");
    }
  };

  const handlePaste = async () => {
    setVerifyError("");
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim();
      if (!cleaned) {
        setVerifyError("Your clipboard is empty. Copy an order number first.");
        return;
      }
      updateOrderNumber(cleaned.replace(/^#/, "").trim());
    } catch {
      setVerifyError(
        "Clipboard access was blocked by your browser. Please paste the order number manually."
      );
    }
  };

  const verifyOrder = async (overrideOrderNumber?: string) => {
    const target = (overrideOrderNumber ?? orderNumber).trim();
    setVerifyError("");
    setSubmitError("");
    setNotice("");

    if (!target) {
      setVerifyError("Please enter your order number.");
      return;
    }

    if (!user && !phone.trim()) {
      setVerifyError("Please enter the phone number used during checkout.");
      return;
    }

    setVerifying(true);
    setVerified(null);
    try {
      const response = await fetch("/api/orders/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: target,
          phone: user ? "" : phone.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setVerifyError(data.error || ORDER_NOT_FOUND_MESSAGE);
        return;
      }
      setVerified(data as VerifyResponse);
    } catch {
      setVerifyError("We could not verify this order. Please check your connection and try again.");
    } finally {
      setVerifying(false);
    }
  };

  const selectOrder = (order: OrderSummary) => {
    const value = formatOrderId(order._id);
    setShowOrders(false);
    updateOrderNumber(value);
    void verifyOrder(value);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError("");
    setNotice("");

    if (!verified) {
      setSubmitError("Please verify your order before requesting cancellation.");
      return;
    }

    if (reason === "Other" && !message.trim()) {
      setSubmitError("Please provide an explanation when selecting Other.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders/whatsapp-cancel-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: verified.order._id,
          phone: user ? "" : phone.trim(),
          reason,
          message: message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSubmitError(data.error || "We could not prepare your WhatsApp request.");
        return;
      }

      setNotice(
        data.notice ||
          "Your WhatsApp cancellation message is ready. Opening WhatsApp does not cancel the order automatically; the seller must review and process it."
      );

      if (data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setSubmitError("Something went wrong while preparing your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={cn("space-y-5", className)}>
      <div className="rounded-3xl border border-black/5 bg-white/70 p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur-xl sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-black text-white">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-gray-950">Order cancellation assistance</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-gray-500">
              Enter your order number, paste it from your order details, or pick an order from
              your history. We verify it securely before showing any details.
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void verifyOrder();
          }}
          className="mt-5 space-y-4"
        >
          <div>
            <label
              htmlFor="cancellation-order-number"
              className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
            >
              Enter your order number
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <input
                  id="cancellation-order-number"
                  type="text"
                  value={orderNumber}
                  onChange={(event) => updateOrderNumber(event.target.value)}
                  placeholder="Paste or enter your order number"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-11 w-full select-all rounded-xl border border-gray-200 bg-white px-4 py-3 pr-12 font-mono text-sm font-semibold text-gray-950 outline-none transition placeholder:font-sans placeholder:font-normal placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10"
                />
                <button
                  type="button"
                  onClick={() => void handlePaste()}
                  title="Paste order number"
                  aria-label="Paste order number from clipboard"
                  className="absolute right-2 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1 rounded-lg border border-black/5 bg-gray-50 px-2 text-[10px] font-bold text-gray-600 transition hover:bg-black hover:text-white"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                  Paste
                </button>
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Verifying...
                  </>
                ) : (
                  "Verify Order"
                )}
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-gray-400">
              Tip: open your order details and tap the copy icon to copy the order number.
            </p>
          </div>

          {!user && (
            <div>
              <label
                htmlFor="cancellation-phone"
                className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
              >
                Checkout phone number
              </label>
              <input
                id="cancellation-phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setVerified(null);
                  setVerifyError("");
                }}
                placeholder="e.g. 0771234567"
                className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-950 outline-none transition placeholder:font-normal placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10"
              />
              <p className="mt-1.5 text-[10px] text-gray-400">
                Guests must provide the same phone number used at checkout. You do not need to
                create an account.
              </p>
            </div>
          )}

          {user && (
            <div className="rounded-2xl border border-black/5 bg-gray-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-gray-500">
                  Signed in as <strong className="text-gray-900">{user.name}</strong>. Your
                  account will be used to verify ownership automatically.
                </p>
                <button
                  type="button"
                  onClick={() => setShowOrders((value) => !value)}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-[11px] font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
                >
                  {showOrders ? "Hide my orders" : "Select from My Orders"}
                  <ArrowRight
                    className={cn("h-3 w-3 transition", showOrders && "rotate-90")}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {showOrders && (
                <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                  {loadingOrders ? (
                    <p className="rounded-xl bg-white p-3 text-[11px] text-gray-400">
                      Loading your orders...
                    </p>
                  ) : orders.length === 0 ? (
                    <p className="rounded-xl bg-white p-3 text-[11px] text-gray-400">
                      You do not have any orders on this account yet.
                    </p>
                  ) : (
                    orders.map((order) => {
                      const active = selectedOrderSummary?._id === order._id;
                      return (
                        <button
                          key={order._id}
                          type="button"
                          onClick={() => selectOrder(order)}
                          className={cn(
                            "flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2.5 text-left text-[11px] transition",
                            active
                              ? "border-black ring-1 ring-black/10"
                              : "border-black/5 hover:border-black/25"
                          )}
                        >
                          <span className="font-mono font-bold text-gray-900">
                            {formatOrderId(order._id)}
                          </span>
                          <span className="font-semibold text-gray-500">{order.status}</span>
                          <span className="font-black text-gray-900">
                            {formatLKR(order.totalAmount)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {verifyError && (
            <div className="flex items-start gap-2 rounded-xl border border-black/10 bg-black/5 p-3 text-xs font-semibold text-gray-900">
              <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{verifyError}</span>
            </div>
          )}
        </form>

        {verified && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white">
            <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                  Verified order number
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyOrderNumber(verified.order.orderNumber)}
                    title="Copy order number"
                    aria-label="Copy verified order number"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/5 bg-gray-50 text-gray-600 transition hover:bg-black hover:text-white"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <p className="select-all font-mono text-lg font-black text-gray-950">
                    {verified.order.orderNumber}
                  </p>
                </div>
                <p className="mt-1 text-[11px] text-gray-400">
                  Placed{" "}
                  {verified.order.createdAt
                    ? new Date(verified.order.createdAt).toLocaleDateString("en-LK", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "—"}
                  {copied ? " • Order number copied successfully" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-black px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                  {verified.order.status}
                </span>
                <span className="rounded-full border border-black/5 bg-gray-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-700">
                  {verified.order.paymentMethod === "BankTransfer"
                    ? "Bank Transfer"
                    : "COD"}{" "}
                  • {verified.order.paymentStatus}
                </span>
              </div>
            </div>

            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="rounded-xl border border-black/5 bg-gray-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                  Product names
                </p>
                <div className="mt-2 space-y-1.5">
                  {verified.order.items.map((item) => (
                    <div
                      key={`${item._id}-${item.name}`}
                      className="flex justify-between gap-3 text-xs"
                    >
                      <span className="min-w-0 truncate font-semibold text-gray-800">
                        {item.name} × {item.quantity}
                      </span>
                      <span className="shrink-0 font-bold text-gray-900">
                        {formatLKR((item.discountPrice || item.price) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-black/5 bg-gray-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                  Order summary
                </p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">Order date</dt>
                    <dd className="font-semibold text-gray-900">
                      {verified.order.createdAt
                        ? new Date(verified.order.createdAt).toLocaleDateString("en-LK")
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">Payment method</dt>
                    <dd className="font-semibold text-gray-900">
                      {verified.order.paymentMethod === "BankTransfer"
                        ? "Bank Transfer"
                        : "Cash on Delivery"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">Payment status</dt>
                    <dd className="font-semibold text-gray-900">
                      {verified.order.paymentStatus}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-black/5 pt-1.5">
                    <dt className="font-bold text-gray-900">Order total</dt>
                    <dd className="font-black text-gray-950">
                      {formatLKR(verified.order.totalAmount)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {verified.eligibility.canCancel ? (
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-black/5 p-4">
                <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-600">
                  <p className="font-bold text-gray-900">Request Order Cancellation</p>
                  <p className="mt-1">{verified.eligibility.message}</p>
                </div>

                <div>
                  <label
                    htmlFor="cancellation-reason"
                    className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
                  >
                    Cancellation reason
                  </label>
                  <select
                    id="cancellation-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-950 outline-none transition focus:border-black focus:ring-2 focus:ring-black/10"
                  >
                    {CANCELLATION_REASONS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cancellation-message"
                    className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
                  >
                    Additional message {reason === "Other" ? "" : "(optional)"}
                  </label>
                  <textarea
                    id="cancellation-message"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={3}
                    placeholder="Share any details that will help the seller review your request."
                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-950 outline-none transition placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10"
                  />
                </div>

                <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-500">
                  <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Important
                  </span>
                  <p className="mt-1">
                    This opens WhatsApp with a pre-filled message. Your order is{" "}
                    <strong>not cancelled</strong> until you send the message and the seller
                    reviews and processes the cancellation. Stock, payment status and refunds
                    stay unchanged until then.
                  </p>
                </div>

                {submitError && (
                  <div className="rounded-xl border border-black/10 bg-black/5 p-3 text-xs font-semibold text-gray-900">
                    {submitError}
                  </div>
                )}
                {notice && (
                  <div className="rounded-xl border border-black bg-black p-3 text-xs font-semibold text-white">
                    {notice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-black px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Preparing request...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      Request cancellation via WhatsApp
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="border-t border-black/5 p-4">
                <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-600">
                  <p className="font-bold text-gray-900">Cancellation unavailable</p>
                  <p className="mt-1">{verified.eligibility.message}</p>
                  {verified.order.cancellation?.status &&
                    verified.order.cancellation.status !== "none" && (
                      <p className="mt-1">
                        Current cancellation state:{" "}
                        <strong className="text-gray-800">
                          {verified.order.cancellation.status}
                        </strong>
                        {verified.order.cancellation.reason
                          ? ` • ${verified.order.cancellation.reason}`
                          : ""}
                      </p>
                    )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/contact"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-xs font-bold text-white transition hover:bg-gray-800"
                  >
                    Contact Support
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/track-order"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold text-gray-900 transition hover:border-black"
                  >
                    Track this order
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
