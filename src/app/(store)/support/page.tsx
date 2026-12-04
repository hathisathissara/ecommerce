// src/app/(store)/support/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import OrderCancellationAssistant from "@/components/OrderCancellationAssistant";

interface SettingsResponse {
  whatsappNumber?: string;
  contactEmail?: string;
}

export default function SupportPage() {
  const { user } = useAuth();
  const [sellerWa, setSellerWa] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data: SettingsResponse = await res.json();
          const cleaned = String(data.whatsappNumber || "").replace(/[^\d]/g, "");
          setSellerWa(cleaned);
          setContactEmail(data.contactEmail || "");
        }
      } catch {
        // The cancellation assistant still works without the quick-chat card.
      } finally {
        setLoadingSettings(false);
      }
    };
    loadSettings();
  }, []);

  const handleDirectWhatsApp = () => {
    setError("");
    if (!sellerWa || sellerWa.length < 8) {
      setError("Seller WhatsApp number is currently unavailable.");
      return;
    }
    const text = encodeURIComponent("Hello, I need assistance with my order at The Lumos Store.");
    window.open(`https://wa.me/${sellerWa}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-screen space-y-8">
      {/* Account Nav */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-2xl">
          {user && (
            <>
              <Link
                href="/account/profile"
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-black transition"
              >
                Profile & Address
              </Link>
              <Link
                href="/account/orders"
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

      {error && (
        <div className="p-3 rounded-xl bg-black/5 border border-black/15 text-xs font-semibold text-gray-900">
          ⚠️ {error}
        </div>
      )}

      {/* Request Order Cancellation via WhatsApp */}
      <OrderCancellationAssistant />
    </div>
  );
}
