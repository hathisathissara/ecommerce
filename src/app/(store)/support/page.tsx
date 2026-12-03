// src/app/(store)/support/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery takes too long",
  "Ordered the wrong product",
  "Changed my mind",
  "Other",
];

interface UserOrderSummary {
  _id: string;
  status: string;
  totalAmount: number;
  customer: { name: string; phone: string };
}

export default function SupportPage() {
  const { user } = useAuth();
  const [sellerWa, setSellerWa] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [loadingSettings, setLoadingSettings] = useState(true);

  // WhatsApp Cancellation Request State
  const [userOrders, setUserOrders] = useState<UserOrderSummary[]>([]);
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState(CANCELLATION_REASONS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          const cleaned = String(data.whatsappNumber || "").replace(/[^\d]/g, "");
          setSellerWa(cleaned);
          setContactEmail(data.contactEmail || "");
        }
      } catch {
        // ignore
      } finally {
        setLoadingSettings(false);
      }
    };
    loadSettings();
  }, []);

  useEffect(() => {
    if (!user) return;
    setPhone((prev) => prev || user.phone || "");
    const loadOrders = async () => {
      try {
        const res = await fetch("/api/user/orders");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setUserOrders(data);
            if (data.length > 0 && !orderId) {
              setOrderId(data[0]._id);
            }
          }
        }
      } catch {
        // ignore
      }
    };
    loadOrders();
  }, [user, orderId]);

  const handleDirectWhatsApp = () => {
    if (!sellerWa || sellerWa.length < 8) {
      setError("Seller WhatsApp number is currently unavailable.");
      return;
    }
    const text = encodeURIComponent("Hello, I need assistance with my order at The Lumos Store.");
    window.open(`https://wa.me/${sellerWa}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const handleWhatsAppCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!orderId.trim()) {
      setError("Please enter or select your Order Number.");
      return;
    }

    if (!user && !phone.trim()) {
      setError("Please enter the Phone Number used during checkout.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders/whatsapp-cancel-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderId.trim(),
          phone: phone.trim(),
          reason,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to verify order details.");
        return;
      }

      setNotice(
        "WhatsApp message prepared. Remember: sending the message does not automatically cancel your order until the seller reviews and approves it."
      );
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-screen space-y-8">
      {/* Account Nav */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-2xl">
          {user && (
            <>
              <Link
                href="/profile"
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-black transition"
              >
                Profile & Address
              </Link>
              <Link
                href="/my-orders"
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-black transition"
              >
                My Orders
              </Link>
            </>
          )}
          <Link
            href="/support"
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-black shadow-sm transition"
          >
            Support
          </Link>
        </div>
        <Link href="/track-order" className="text-xs font-bold text-gray-600 hover:text-black">
          Track / Cancel Order ➔
        </Link>
      </div>

      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
          Customer Support
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Get help with order tracking, WhatsApp cancellation assistance, or general inquiries.
        </p>
      </div>

      {/* Support Quick Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={handleDirectWhatsApp}
          disabled={loadingSettings}
          className="p-5 rounded-3xl bg-white border border-gray-200 hover:border-black transition text-left space-y-2"
        >
          <span className="inline-flex w-9 h-9 rounded-2xl bg-[#25D366]/15 text-[#128C7E] items-center justify-center font-black text-lg">
            💬
          </span>
          <h3 className="font-black text-sm text-gray-900">WhatsApp Support</h3>
          <p className="text-xs text-gray-500">Chat directly with the seller for quick help.</p>
        </button>

        <Link
          href="/track-order"
          className="p-5 rounded-3xl bg-white border border-gray-200 hover:border-black transition text-left space-y-2"
        >
          <span className="inline-flex w-9 h-9 rounded-2xl bg-gray-100 text-black items-center justify-center text-lg">
            📦
          </span>
          <h3 className="font-black text-sm text-gray-900">Track My Order</h3>
          <p className="text-xs text-gray-500">Check live order & delivery status.</p>
        </Link>

        <Link
          href="/contact"
          className="p-5 rounded-3xl bg-white border border-gray-200 hover:border-black transition text-left space-y-2"
        >
          <span className="inline-flex w-9 h-9 rounded-2xl bg-gray-100 text-black items-center justify-center text-lg">
            ✉️
          </span>
          <h3 className="font-black text-sm text-gray-900">General Inquiry</h3>
          <p className="text-xs text-gray-500">
            {contactEmail ? `Email ${contactEmail}` : "Send us a general support message."}
          </p>
        </Link>
      </div>

      {/* Request Order Cancellation via WhatsApp */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 space-y-5">
        <div className="border-b border-gray-100 pb-4">
          <h2 className="text-lg font-black text-gray-900">
            Request Order Cancellation via WhatsApp
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            We verify your order from the database and pre-fill a WhatsApp cancellation request.
            Opening WhatsApp does <strong>not</strong> automatically cancel your order.
          </p>
        </div>

        <form onSubmit={handleWhatsAppCancelSubmit} className="space-y-4">
          {user && userOrders.length > 0 ? (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                Select Your Order *
              </label>
              <select
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-black"
              >
                {userOrders.map((o) => (
                  <option key={o._id} value={o._id}>
                    #{o._id.slice(-8).toUpperCase()} — {o.status} (LKR {o.totalAmount.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Order Number *
                </label>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="Order ID or last 8 chars"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-black"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Checkout Phone Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0771234567"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-black"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              Cancellation Reason *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-black"
            >
              {CANCELLATION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              Additional Message (Optional)
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Any extra details for the seller..."
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-black"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-black/5 border border-black/15 text-xs font-semibold text-gray-900">
              ⚠️ {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-gray-100 border border-black/15 text-xs font-semibold text-gray-900">
              ✓ {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || loadingSettings}
            className="w-full bg-black text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition disabled:opacity-50"
          >
            {submitting ? "Verifying Order..." : "Send Request via WhatsApp"}
          </button>
        </form>
      </div>
    </div>
  );
}
