// src/app/(store)/track-order/page.tsx
"use client";

import { useState, useEffect, Suspense, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import CancelOrderModal from "@/components/CancelOrderModal";

interface TrackedOrderType {
  _id: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city?: string;
    postalCode?: string;
  };
  deliveryNotes?: string;
  status: "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
  paymentMethod: "COD" | "BankTransfer";
  paymentStatus?: "Pending" | "Completed" | "RefundPending" | "Refunded";
  cancellation?: {
    status: "none" | "requested" | "approved" | "rejected" | "cancelled" | "whatsapp_request";
    reason?: string;
    comments?: string;
    adminNote?: string;
  };
  canCancel?: boolean;
  totalAmount: number;
  createdAt: string;
  items: Array<{ _id: string; name: string; quantity: number; price: number; discountPrice?: number }>;
}

function TrackOrderContent() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get("orderId") || searchParams.get("id") || "";

  const [orderId, setOrderId] = useState(initialOrderId);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackedOrderType | null>(null);
  const [loading, setLoading] = useState(false);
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

  const performTrack = useCallback(
    async (targetId: string, targetPhone: string, loggedIn: boolean) => {
      if (!targetId.trim()) {
        setError("Please enter your Order Number.");
        return;
      }
      if (!loggedIn && !targetPhone.trim()) {
        setError("Please enter both your Order Number and Checkout Phone Number.");
        return;
      }

      setLoading(true);
      setError("");
      setNotice("");
      setOrder(null);

      try {
        const res = await fetch("/api/orders/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: targetId.trim(),
            phone: loggedIn ? "" : targetPhone.trim(),
            requirePhoneVerification: true,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          setOrder(data);
        } else {
          setError(data.error || "No matching order found.");
        }
      } catch {
        setError("Failed to verify order details. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!initialOrderId || authLoading || !user) return;
    const timer = window.setTimeout(() => {
      performTrack(initialOrderId, "", true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialOrderId, authLoading, user, performTrack]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    await performTrack(orderId, phone, Boolean(user));
  };

  const getStatusStep = (status: string) => {
    if (status === "Pending" || status === "Confirmed") return 1;
    if (status === "Processing") return 2;
    if (status === "Shipped" || status === "Delivered") return 3;
    return 0;
  };

  const currentStep = order ? getStatusStep(order.status) : 0;

  return (
    <div className="bg-white min-h-screen">
      {/* Header */}
      <div className="border-b border-gray-100 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <nav className="flex items-center gap-2 text-xs text-gray-400 mb-3">
            <Link href="/" className="hover:text-gray-700 transition">Home</Link>
            <span>›</span>
            <span className="text-gray-700 font-medium">Track / Cancel Order</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
            Track or Cancel Your Order
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Verify your Order Number and Checkout Phone Number to view live status or cancel an eligible order.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {/* Verification Form */}
        <div className="bg-white border border-gray-200 p-6 sm:p-8 rounded-3xl shadow-sm">
          <form onSubmit={handleTrack} className="space-y-4">
            <div className={`grid grid-cols-1 ${user ? "" : "sm:grid-cols-2"} gap-4`}>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Order Number *
                </label>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="Order ID or last 8 chars"
                  className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:border-black outline-none bg-white text-gray-900"
                  required
                />
              </div>
              {!user && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Checkout Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0771234567"
                    className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:border-black outline-none bg-white text-gray-900"
                    required
                  />
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-black text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition disabled:opacity-60"
            >
              {loading ? "Checking..." : user ? "View My Order" : "Verify & View Order"}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-3 bg-black/5 border border-black/15 text-gray-900 text-xs rounded-xl font-semibold text-center">
              ⚠️ {error}
            </div>
          )}
        </div>

        {notice && (
          <div className="p-4 bg-black text-white text-xs font-bold rounded-2xl text-center">
            ✓ {notice}
          </div>
        )}

        {/* Verified Order Details */}
        {order && (
          <div className="bg-white border border-gray-200 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6">
            <div className="flex flex-wrap justify-between items-start gap-3 border-b border-gray-100 pb-4">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase">Order Number</p>
                <div className="flex items-center gap-2">
                  <p
                    className="select-all font-mono text-lg font-black text-gray-900"
                    title="Select or copy the order number"
                  >
                    #{order._id.slice(-8).toUpperCase()}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void copyOrderNumber(`#${order._id.slice(-8).toUpperCase()}`)
                    }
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
                <p className="text-xs text-gray-400 mt-0.5">
                  Placed on {new Date(order.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase bg-black text-white">
                  {order.status}
                </span>
                <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-gray-100 text-gray-800">
                  {order.paymentMethod === "COD" ? "COD" : "Bank Transfer"} •{" "}
                  {order.paymentStatus || "Pending"}
                </span>
              </div>
            </div>

            {/* Timeline */}
            {order.status === "Cancelled" ? (
              <div className="p-4 rounded-2xl bg-gray-100 border border-gray-200 text-center text-xs font-bold text-gray-800">
                This order has been Cancelled.
                {order.cancellation?.reason && (
                  <span className="block text-gray-500 font-normal mt-1">
                    Reason: {order.cancellation.reason}
                  </span>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3 text-center text-xs font-bold">
                {["Pending", "Processing", "Shipped"].map((label, idx) => {
                  const active = currentStep >= idx + 1;
                  return (
                    <div key={label} className="space-y-2">
                      <div
                        className={`h-2 rounded-full ${active ? "bg-black" : "bg-gray-100"}`}
                      />
                      <p className={active ? "text-black" : "text-gray-400"}>{label}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Cancellation Request Status Banner */}
            {order.cancellation?.status === "requested" && (
              <div className="p-3.5 rounded-2xl bg-gray-100 border border-black/15 text-xs font-semibold text-gray-900">
                ⏳ Cancellation Request Submitted — awaiting admin approval and refund review.
              </div>
            )}
            {order.cancellation?.status === "rejected" && (
              <div className="p-3.5 rounded-2xl bg-gray-100 border border-black/15 text-xs font-semibold text-gray-900">
                Cancellation request was rejected.
                {order.cancellation.adminNote ? ` Note: ${order.cancellation.adminNote}` : ""}
              </div>
            )}

            {/* Delivery Info */}
            <div className="bg-gray-50 rounded-2xl p-4 text-xs space-y-1">
              <p className="font-bold uppercase text-[10px] text-gray-400">Delivery Information</p>
              <p className="font-bold text-gray-900">
                {order.customer.name} • {order.customer.phone}
              </p>
              <p className="text-gray-600">
                {order.customer.address}
                {order.customer.city ? `, ${order.customer.city}` : ""}
                {order.customer.postalCode ? ` ${order.customer.postalCode}` : ""}
              </p>
              {order.deliveryNotes && (
                <p className="text-gray-500 italic">Note: {order.deliveryNotes}</p>
              )}
            </div>

            {/* Ordered Items */}
            <div className="divide-y divide-gray-100">
              {order.items.map((item) => (
                <div key={item._id} className="py-2.5 flex justify-between text-xs">
                  <span className="font-semibold text-gray-800">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-bold text-gray-900">
                    LKR {((item.discountPrice || item.price) * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center border-t pt-4">
              <span className="font-bold text-sm text-gray-600">Total Amount</span>
              <span className="text-lg font-black text-gray-900">
                LKR {order.totalAmount.toLocaleString()}
              </span>
            </div>

            {/* Cancel Order or Support Guidance */}
            <div className="border-t pt-4 flex flex-col sm:flex-row gap-3 justify-between items-center">
              {order.canCancel ? (
                <>
                  <p className="text-xs text-gray-500">
                    This order is eligible for cancellation.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(true)}
                    className="w-full sm:w-auto bg-black text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition"
                  >
                    Cancel Order
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-gray-500">
                    Online cancellation is unavailable for this order status. Need help?
                  </p>
                  <Link
                    href="/support"
                    className="w-full sm:w-auto text-center border border-black text-black px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-black hover:text-white transition"
                  >
                    Contact Support →
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {showCancelModal && order && (
        <CancelOrderModal
          orderId={order._id}
          phone={user ? undefined : phone}
          isPaidBankTransfer={
            order.paymentMethod === "BankTransfer" && order.paymentStatus === "Completed"
          }
          onClose={() => setShowCancelModal(false)}
          onSuccess={(res) => {
            setShowCancelModal(false);
            setNotice(res.message);
            const updated = res.order as TrackedOrderType;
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

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<p className="text-center py-20 text-xs text-gray-400">Loading...</p>}>
      <TrackOrderContent />
    </Suspense>
  );
}
