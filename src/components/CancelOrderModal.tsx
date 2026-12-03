// src/components/CancelOrderModal.tsx
"use client";

import { useState } from "react";

const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery takes too long",
  "Ordered the wrong product",
  "Changed my mind",
  "Other",
];

interface CancelOrderModalProps {
  orderId: string;
  phone?: string;
  isPaidBankTransfer?: boolean;
  onClose: () => void;
  onSuccess: (result: {
    mode: "cancelled" | "requested";
    message: string;
    order: unknown;
  }) => void;
}

export default function CancelOrderModal({
  orderId,
  phone,
  isPaidBankTransfer,
  onClose,
  onSuccess,
}: CancelOrderModalProps) {
  const [reason, setReason] = useState(CANCELLATION_REASONS[0]);
  const [comments, setComments] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleProceed = () => {
    if (reason === "Other" && !comments.trim()) {
      setError("Please explain your cancellation reason.");
      return;
    }
    setError("");
    setConfirmStep(true);
  };

  const handleConfirmCancel = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/orders/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          reason,
          comments: comments.trim(),
          phone: phone || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to cancel order.");
        setConfirmStep(false);
        return;
      }
      onSuccess({
        mode: data.mode,
        message: data.message,
        order: data.order,
      });
    } catch {
      setError("Something went wrong. Please try again.");
      setConfirmStep(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border border-black/10 shadow-2xl max-w-md w-full p-6 space-y-5">
        {!confirmStep ? (
          <>
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-gray-900">Cancel Order</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Order #{orderId.slice(-8).toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:text-black font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {isPaidBankTransfer && (
              <div className="bg-gray-50 border border-black/10 p-3 rounded-2xl text-xs text-gray-700">
                Because your Bank Transfer payment is completed, this will submit a{" "}
                <strong>Cancellation Request</strong> for admin review and manual refund.
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Select Reason *
              </label>
              <div className="space-y-1.5">
                {CANCELLATION_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                      reason === r
                        ? "border-black bg-gray-50 text-black"
                        : "border-gray-200 text-gray-700 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancel-reason"
                      checked={reason === r}
                      onChange={() => setReason(r)}
                      className="accent-black"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                Additional Comments {reason === "Other" ? "*" : "(Optional)"}
              </label>
              <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                rows={2}
                placeholder="Share any additional details..."
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs outline-none focus:border-black"
              />
            </div>

            {error && (
              <p className="text-xs font-semibold text-gray-900 bg-black/5 border border-black/10 p-2.5 rounded-xl">
                ⚠️ {error}
              </p>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl border border-gray-300 text-xs font-bold uppercase tracking-wider text-gray-700 hover:border-black"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={handleProceed}
                className="flex-1 py-3 rounded-xl bg-black text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800"
              >
                Continue
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-full bg-gray-100 mx-auto flex items-center justify-center text-xl">
                ⚠️
              </div>
              <h3 className="text-lg font-black text-gray-900">
                Are you sure you want to cancel this order?
              </h3>
              <p className="text-xs text-gray-500">
                Reason: <strong className="text-gray-800">{reason}</strong>
              </p>
            </div>

            {error && (
              <p className="text-xs font-semibold text-gray-900 bg-black/5 border border-black/10 p-2.5 rounded-xl">
                ⚠️ {error}
              </p>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => setConfirmStep(false)}
                className="flex-1 py-3 rounded-xl border border-gray-300 text-xs font-bold uppercase tracking-wider text-gray-700 hover:border-black"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmCancel}
                className="flex-1 py-3 rounded-xl bg-black text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800 disabled:opacity-50"
              >
                {loading ? "Processing..." : "Yes, Cancel Order"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
