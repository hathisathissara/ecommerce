// src/app/(store)/account/support/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleAlert,
  Headphones,
  Mail,
  MessageCircle,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  ButtonLink,
  GlassCard,
  PageHeader,
  PrimaryButton,
} from "@/components/account/DashboardUI";
import OrderCancellationAssistant from "@/components/OrderCancellationAssistant";

interface SettingsResponse {
  whatsappNumber?: string;
  contactEmail?: string;
  storeName?: string;
}

export default function AccountSupportPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SettingsResponse>({});
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [error, setError] = useState("");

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

  const handleDirectWhatsApp = () => {
    setError("");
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
        <div className="rounded-2xl border border-black/10 bg-white p-3.5 text-xs font-semibold text-gray-900">
          {error}
        </div>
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
        <div id="cancellation">
          <OrderCancellationAssistant />
        </div>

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
            <div className="mt-3 flex items-start gap-1.5 rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Opening WhatsApp never cancels an order by itself. The seller must review and
                process the cancellation from the Admin Dashboard.
              </span>
            </div>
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
