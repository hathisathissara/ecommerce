// src/app/(store)/account/support/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleAlert,
  ExternalLink,
  Headphones,
  Mail,
  MessageCircle,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  ButtonLink,
  GlassCard,
  PageHeader,
  PrimaryButton,
  Skeleton,
  TextAreaField,
  TextField,
} from "@/components/account/DashboardUI";
import { formatLKR, formatOrderId, type CustomerOrder } from "@/lib/account";

const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery takes too long",
  "Ordered the wrong product",
  "Changed my mind",
  "Other",
];

interface SettingsResponse {
  whatsappNumber?: string;
  contactEmail?: string;
  storeName?: string;
}

export default function AccountSupportPage() {
  const { user } = useAuth();

  const [settings, setSettings] = useState<SettingsResponse>({});
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [reason, setReason] = useState(CANCELLATION_REASONS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const sellerWhatsApp = useMemo(
    () => String(settings.whatsappNumber || "").replace(/[^\d]/g, ""),
    [settings.whatsappNumber]
  );

  useEffect(() => {
    let cancelled = false;
    const loadSettings = async () => {
      try {
        const response = await fetch("/api/settings", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (!cancelled) setSettings(data);
        }
      } catch {
        // Settings are optional for rendering support options.
      } finally {
        if (!cancelled) setLoadingSettings(false);
      }
    };
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadOrders = async () => {
      try {
        const response = await fetch("/api/user/orders", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (!cancelled && Array.isArray(data)) {
            setOrders(data);
            if (data.length > 0) setOrderId((previous) => previous || data[0]._id);
          }
        }
      } catch {
        // Manual order entry is still available.
      } finally {
        if (!cancelled) setLoadingOrders(false);
      }
    };
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedOrder = orders.find((order) => order._id === orderId);

  const handleDirectWhatsApp = () => {
    setError("");
    setNotice("");
    if (!sellerWhatsApp || sellerWhatsApp.length < 8) {
      setError(
        "The seller's WhatsApp number is not available right now. Please use email support instead."
      );
      return;
    }
    const text = encodeURIComponent(
      `Hello${user?.name ? `, this is ${user.name}` : ""}. I need help with my account or order.`
    );
    window.open(`https://wa.me/${sellerWhatsApp}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const handleCancellationSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!orderId.trim()) {
      setError("Select an order or enter your order number.");
      return;
    }
    if (!user && !phone.trim()) {
      setError("Enter the phone number used when placing the order.");
      return;
    }
    if (reason === "Other" && !message.trim()) {
      setError("Please describe your reason when selecting Other.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders/whatsapp-cancel-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderId.trim(),
          phone: phone.trim(),
          reason,
          message: message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We could not verify this order. Please check the details.");
        return;
      }

      setNotice(
        "Your WhatsApp cancellation request is ready. Opening WhatsApp does not cancel the order automatically; the seller must review and approve it."
      );
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      setError("Something went wrong while preparing your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Help & Support"
        title="Customer Support"
        description="Get help with an order, prepare a cancellation request, or chat with the seller directly on WhatsApp."
        actions={
          <PrimaryButton type="button" onClick={handleDirectWhatsApp} disabled={loadingSettings}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Chat on WhatsApp
          </PrimaryButton>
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

      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={handleDirectWhatsApp}
          disabled={loadingSettings}
          className="group flex items-start gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 text-left backdrop-blur-xl transition hover:border-black/20 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:opacity-60"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-black text-gray-900">WhatsApp support</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-gray-400">
              Chat directly with the seller for quick help.
            </span>
          </span>
        </button>

        <Link
          href="/account/track"
          className="group flex items-start gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:border-black/20 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-black text-gray-900">Track an order</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-gray-400">
              See live status and delivery progress.
            </span>
          </span>
        </Link>

        <Link
          href="/contact"
          className="group flex items-start gap-3 rounded-2xl border border-black/5 bg-white/70 p-4 backdrop-blur-xl transition hover:border-black/20 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-black text-gray-900">General inquiry</span>
            <span className="mt-0.5 block truncate text-[11px] leading-relaxed text-gray-400">
              {settings.contactEmail ? `Email ${settings.contactEmail}` : "Send us a message"}
            </span>
          </span>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <GlassCard className="p-5 sm:p-6" id="cancellation">
          <div className="mb-5 border-b border-black/5 pb-4">
            <h2 className="flex items-center gap-2 text-sm font-black text-gray-950">
              <Package className="h-4 w-4" aria-hidden="true" />
              Order cancellation assistance
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-gray-400">
              We verify your order from the database and prepare a WhatsApp message with your order
              and customer details. Opening WhatsApp does <strong>not</strong> cancel the order
              automatically.
            </p>
          </div>

          {loadingOrders ? (
            <div className="space-y-4">
              <Skeleton className="h-16 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-10 rounded-xl" />
            </div>
          ) : (
            <form onSubmit={handleCancellationSubmit} className="space-y-4">
              {orders.length > 0 ? (
                <div>
                  <label
                    htmlFor="cancellation-order"
                    className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
                  >
                    Select your order *
                  </label>
                  <select
                    id="cancellation-order"
                    value={orderId}
                    onChange={(event) => setOrderId(event.target.value)}
                    className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-950 outline-none transition focus:border-black focus:ring-2 focus:ring-black/10"
                  >
                    {orders.map((order) => (
                      <option key={order._id} value={order._id}>
                        {formatOrderId(order._id)} — {order.status} — {formatLKR(order.totalAmount)}
                      </option>
                    ))}
                  </select>
                  {selectedOrder && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] text-gray-600">
                      <span className="font-bold text-gray-900">
                        {formatOrderId(selectedOrder._id)}
                      </span>
                      <span>Status: {selectedOrder.status}</span>
                      <span>Total: {formatLKR(selectedOrder.totalAmount)}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="Order number *"
                    name="orderId"
                    value={orderId}
                    onChange={(event) => setOrderId(event.target.value)}
                    placeholder="Order ID or last 8 characters"
                    required
                  />
                  <TextField
                    label="Checkout phone number *"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="e.g. 077 123 4567"
                    required
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="cancellation-reason"
                  className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
                >
                  Cancellation reason *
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

              <TextAreaField
                label={
                  reason === "Other" ? "Additional message *" : "Additional message (optional)"
                }
                name="message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={3}
                placeholder="Share any details that will help the seller review your request."
              />

              <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-500">
                <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  What happens next
                </span>
                <p className="mt-1">
                  The seller receives your WhatsApp message and reviews the cancellation. Stock and
                  refunds are only adjusted after approval.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-black/5 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href="/account/track"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 transition hover:text-black"
                >
                  Track order instead <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                <PrimaryButton type="submit" disabled={submitting || loadingSettings}>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {submitting ? "Preparing request..." : "Prepare WhatsApp request"}
                </PrimaryButton>
              </div>
            </form>
          )}
        </GlassCard>

        <div className="space-y-4" id="whatsapp">
          <GlassCard className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <Headphones className="h-4 w-4 text-gray-500" aria-hidden="true" />
              <h2 className="text-xs font-black text-gray-950">Contact channels</h2>
            </div>
            <div className="space-y-2 text-[11px]">
              <button
                type="button"
                onClick={handleDirectWhatsApp}
                disabled={loadingSettings}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-black/5 bg-gray-50 p-3 text-left font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-60"
              >
                <span className="inline-flex items-center gap-2">
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp
                </span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
              <Link
                href="/contact"
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-black/5 bg-gray-50 p-3 font-semibold text-gray-700 transition hover:bg-gray-100"
              >
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Email support
                </span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
              <Link
                href="/account/track"
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-black/5 bg-gray-50 p-3 font-semibold text-gray-700 transition hover:bg-gray-100"
              >
                <span className="inline-flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  Track order
                </span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <CircleAlert className="h-4 w-4 text-gray-500" aria-hidden="true" />
              <h2 className="text-xs font-black text-gray-950">Before you cancel</h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-4 text-[11px] leading-relaxed text-gray-500">
              <li>Orders can be cancelled online while pending, confirmed or processing.</li>
              <li>Shipped or delivered orders need direct seller assistance.</li>
              <li>Paid bank transfers may require refund review before cancellation.</li>
            </ul>
            <ButtonLink href="/account/orders" variant="secondary" className="mt-3 w-full">
              View my orders
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
