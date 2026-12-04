// src/app/(store)/checkout/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";

const CHECKOUT_DRAFT_KEY = "lumos_checkout_draft";

interface CheckoutDraft {
  step?: number;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  deliveryNotes?: string;
  paymentMethod?: "COD" | "BankTransfer";
}

function loadCheckoutDraft(): CheckoutDraft {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function CheckoutPage() {
  const { cartItems, cartTotal, clearCart } = useCart();
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Multi-step Checkout (1: Contact, 2: Delivery, 3: Payment & Review)
  const [step, setStep] = useState<number>(1);

  // Customer Contact & Delivery Details
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "BankTransfer">("COD");
  const [slipFile, setSlipFile] = useState<File | null>(null);

  // Promo Code Accordion (Collapsed by default)
  const [promoExpanded, setPromoExpanded] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string>("");
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  const [dbSettings, setDbSettings] = useState<{
    freeDeliveryThreshold: number;
    deliveryCharge: number;
    bankName?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankBranch?: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Restore temporary checkout draft + fetch latest settings & profile
  useEffect(() => {
    const draft = loadCheckoutDraft();
    if (draft.step && draft.step >= 1 && draft.step <= 3) setStep(draft.step);
    if (draft.name) setName(draft.name);
    if (draft.email) setEmail(draft.email);
    if (draft.phone) setPhone(draft.phone);
    if (draft.address) setAddress(draft.address);
    if (draft.city) setCity(draft.city);
    if (draft.postalCode) setPostalCode(draft.postalCode);
    if (draft.deliveryNotes) setDeliveryNotes(draft.deliveryNotes);
    if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);

    setMounted(true);

    const fetchDbSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) setDbSettings(await res.json());
      } catch (err) {
        console.error("Failed to load settings", err);
      }
    };
    fetchDbSettings();
    refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-fill missing fields from latest logged-in user's profile (never auto-fills deliveryNotes)
  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setEmail((prev) => prev || user.email || "");
      setPhone((prev) => prev || user.phone || "");
      setAddress((prev) => prev || user.address || "");
      setCity((prev) => prev || user.city || "");
      setPostalCode((prev) => prev || user.postalCode || "");
    }
  }, [user]);

  // Persist temporary checkout form state across refreshes/navigation
  useEffect(() => {
    if (!mounted || typeof window === "undefined") return;
    const draft: CheckoutDraft = {
      step,
      name,
      email,
      phone,
      address,
      city,
      postalCode,
      deliveryNotes,
      paymentMethod,
    };
    localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  }, [mounted, step, name, email, phone, address, city, postalCode, deliveryNotes, paymentMethod]);

  const handleUseSavedAddress = useCallback(() => {
    if (!user) return;
    setName(user.name || "");
    setEmail(user.email || "");
    setPhone(user.phone || "");
    setAddress(user.address || "");
    setCity(user.city || "");
    setPostalCode(user.postalCode || "");
    setError("");
  }, [user]);

  if (!mounted) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-xs font-medium text-gray-400 animate-pulse">Loading Checkout...</p>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-base font-bold text-gray-800">Your cart is empty.</p>
        <Link
          href="/products"
          className="bg-black text-white px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition"
        >
          Browse Products →
        </Link>
      </div>
    );
  }

  const validateStep1 = () => {
    if (!name.trim()) {
      setError("Please enter your full name.");
      return false;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setError("Please enter a valid phone number.");
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return false;
    }
    setError("");
    return true;
  };

  const validateStep2 = () => {
    if (!address.trim()) {
      setError("Please enter your delivery address.");
      return false;
    }
    if (!city.trim()) {
      setError("Please enter your city.");
      return false;
    }
    setError("");
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleApplyCouponClick = async () => {
    if (!couponCode) return;

    if (!email.trim()) {
      setCouponError("Please enter your email address first to apply a coupon.");
      return;
    }

    setCouponLoading(true);
    setCouponError("");

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode,
          totalAmount: cartTotal,
          email: email.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setAppliedCoupon(data.code);
        setDiscountAmount(data.discountAmount);
        setCouponCode("");
      } else {
        setCouponError(data.error || "Invalid coupon");
        setDiscountAmount(0);
        setAppliedCoupon("");
      }
    } catch {
      setCouponError("Failed to apply coupon");
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon("");
    setDiscountAmount(0);
    setCouponError("");
  };

  const originalSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalProductDiscount = cartItems.reduce(
    (sum, item) =>
      sum + (item.discountPrice ? (item.price - item.discountPrice) * item.quantity : 0),
    0
  );

  const deliveryCharge = dbSettings
    ? cartTotal >= dbSettings.freeDeliveryThreshold
      ? 0
      : dbSettings.deliveryCharge
    : 350;

  const finalTotal = Math.max(
    0,
    originalSubtotal - totalProductDiscount - discountAmount + deliveryCharge
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }

    if (paymentMethod === "BankTransfer" && !slipFile) {
      setError("Please upload your bank transfer slip to complete the order.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let slipUrl = "";

      if (paymentMethod === "BankTransfer" && slipFile) {
        const formData = new FormData();
        formData.append("file", slipFile);
        const uploadRes = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error("Failed to upload bank slip.");
        slipUrl = uploadData.url;
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            city: city.trim(),
            postalCode: postalCode.trim(),
            deliveryNotes: deliveryNotes.trim(),
          },
          items: cartItems,
          totalAmount: finalTotal,
          shippingFee: deliveryCharge,
          couponCode: appliedCoupon || undefined,
          discountAmount,
          paymentMethod,
          bankSlip: slipUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");

      localStorage.removeItem(CHECKOUT_DRAFT_KEY);
      clearCart();
      router.push(`/order-success?orderId=${data.orderId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { num: 1, label: "Contact" },
    { num: 2, label: "Delivery" },
    { num: 3, label: "Payment" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-h-screen">
      {/* Header & Step Progress Indicator */}
      <div className="mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Checkout
          </h1>
          {user ? (
            <span className="text-xs font-semibold text-gray-700 bg-gray-100 border border-black/10 px-3 py-1 rounded-full">
              ✓ Signed in as {user.name}
            </span>
          ) : (
            <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
              Guest Checkout
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-2xl">
          {steps.map((s) => {
            const isActive = step === s.num;
            const isCompleted = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num);
                }}
                className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition ${
                  isActive
                    ? "bg-black text-white border-black shadow-sm"
                    : isCompleted
                    ? "bg-gray-100 text-gray-900 border-black/15 hover:bg-gray-200/70"
                    : "bg-white text-gray-400 border-gray-200 cursor-default"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center flex-shrink-0 ${
                    isActive
                      ? "bg-white text-black"
                      : isCompleted
                      ? "bg-black text-white"
                      : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {isCompleted ? "✓" : s.num}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider truncate">
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="bg-black/5 border border-black/15 text-gray-900 text-xs font-semibold p-3.5 rounded-2xl mb-6">
          ⚠️ {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left side (col-span-7): Current Step Form */}
        <div className="lg:col-span-7 bg-white/85 backdrop-blur-md p-6 sm:p-8 rounded-3xl border border-black/10 shadow-sm space-y-6">
          {/* STEP 1: CONTACT */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-lg font-black text-gray-900">1. Contact Information</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    We&apos;ll send your order invoice and tracking updates here.
                  </p>
                </div>
                {user && (
                  <Link
                    href="/account/profile"
                    className="text-xs font-bold text-gray-600 hover:text-black underline"
                  >
                    Edit Profile
                  </Link>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Kasun Perera"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0771234567"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="bg-black text-white px-8 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition"
                >
                  Continue to Delivery →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: DELIVERY */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-lg font-black text-gray-900">2. Delivery Address</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Where should we deliver your order?
                  </p>
                </div>
                {user && (
                  <button
                    type="button"
                    onClick={handleUseSavedAddress}
                    className="text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-900 px-3 py-1.5 rounded-full transition"
                  >
                    Use saved address
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Street Address *
                  </label>
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={2}
                    placeholder="No, Street, Apartment..."
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                      City *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Colombo"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 00100"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Additional Delivery Notes (Optional)
                  </label>
                  <textarea
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    rows={2}
                    placeholder="e.g. Please call before delivery / Leave with security"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-black/10 focus:border-black outline-none bg-white text-sm text-gray-950 transition"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                  className="px-6 py-3.5 rounded-xl border border-gray-300 font-bold text-xs uppercase tracking-wider text-gray-700 hover:border-black hover:text-black transition"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="bg-black text-white px-8 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition"
                >
                  Continue to Payment →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PAYMENT & REVIEW */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h2 className="text-lg font-black text-gray-900">3. Payment & Review</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Review your details and select a payment method.
                </p>
              </div>

              {/* Compact Review Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold uppercase text-[10px] text-gray-400">Contact</span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="font-bold text-black underline text-[11px]"
                    >
                      Edit
                    </button>
                  </div>
                  <p className="font-bold text-gray-900">{name}</p>
                  <p className="text-gray-600">{phone}</p>
                  <p className="text-gray-600 truncate">{email}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold uppercase text-[10px] text-gray-400">Delivery</span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="font-bold text-black underline text-[11px]"
                    >
                      Edit
                    </button>
                  </div>
                  <p className="font-bold text-gray-900 line-clamp-1">{address}</p>
                  <p className="text-gray-600">
                    {city}
                    {postalCode ? `, ${postalCode}` : ""}
                  </p>
                  {deliveryNotes && (
                    <p className="text-gray-500 italic line-clamp-1">Note: {deliveryNotes}</p>
                  )}
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Payment Method
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("COD")}
                    className={`flex-1 py-3.5 border-2 rounded-2xl text-xs font-bold uppercase tracking-wider transition ${
                      paymentMethod === "COD"
                        ? "border-black bg-gray-100 text-black"
                        : "border-gray-200 text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    💵 Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("BankTransfer")}
                    className={`flex-1 py-3.5 border-2 rounded-2xl text-xs font-bold uppercase tracking-wider transition ${
                      paymentMethod === "BankTransfer"
                        ? "border-black bg-gray-100 text-black"
                        : "border-gray-200 text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    🏦 Bank Transfer
                  </button>
                </div>

                {paymentMethod === "BankTransfer" && dbSettings && (
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5 text-xs">
                    <p className="font-bold text-gray-900">Bank Account Details:</p>
                    <p>• Bank: {dbSettings.bankName}</p>
                    <p>• Account Name: {dbSettings.bankAccountName}</p>
                    <p>• Account Number: {dbSettings.bankAccountNumber}</p>
                    <p>• Branch: {dbSettings.bankBranch}</p>

                    <div className="pt-2">
                      <label className="block text-xs font-bold mb-1.5 text-gray-900">
                        Upload Bank Slip *
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setSlipFile(e.target.files?.[0] || null)}
                        className="w-full p-2 border rounded-xl bg-white text-xs"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(2);
                  }}
                  className="px-6 py-3.5 rounded-xl border border-gray-300 font-bold text-xs uppercase tracking-wider text-gray-700 hover:border-black hover:text-black transition"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 sm:flex-initial bg-black text-white px-8 py-4 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition disabled:bg-gray-400"
                >
                  {loading ? "Placing Order..." : `Place Order • LKR ${finalTotal.toFixed(0)}`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right side (col-span-5): Sticky Order Summary & Promo Accordion */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-gray-50/90 backdrop-blur-md p-6 rounded-3xl border border-black/10 space-y-5 h-fit">
          <h2 className="text-lg font-black text-gray-900 border-b border-black/10 pb-3">
            Order Summary
          </h2>
          <div className="divide-y max-h-48 overflow-y-auto pr-1">
            {cartItems.map((item) => (
              <div key={item._id} className="py-2.5 flex justify-between text-sm">
                <div className="pr-3">
                  <p className="font-semibold text-gray-900 text-xs sm:text-sm">{item.name}</p>
                  <p className="text-[11px] text-gray-500">Qty: {item.quantity}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  {item.discountPrice ? (
                    <>
                      <div className="font-bold text-xs sm:text-sm">
                        LKR {(item.discountPrice * item.quantity).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-gray-400 line-through">
                        LKR {(item.price * item.quantity).toLocaleString()}
                      </div>
                    </>
                  ) : (
                    <span className="font-bold text-xs sm:text-sm">
                      LKR {(item.price * item.quantity).toLocaleString()}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Promo Code Accordion (Collapsed by default) */}
          <div className="border-t border-black/10 pt-4">
            <button
              type="button"
              onClick={() => setPromoExpanded((prev) => !prev)}
              aria-expanded={promoExpanded}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/80 backdrop-blur-md border border-black/10 hover:border-black/25 transition text-left"
            >
              <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-gray-900">
                <span>Have a Promo Code?</span>
                {appliedCoupon && (
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black text-white">
                    {appliedCoupon}
                  </span>
                )}
              </span>
              <svg
                className={`w-4 h-4 text-gray-800 transition-transform duration-200 ${
                  promoExpanded ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div
              className={`grid transition-all duration-300 ease-out ${
                promoExpanded
                  ? "grid-rows-[1fr] opacity-100 mt-3"
                  : "grid-rows-[0fr] opacity-0 pointer-events-none"
              }`}
            >
              <div className="overflow-hidden">
                {appliedCoupon ? (
                  <div className="bg-white/85 backdrop-blur-md border border-black/15 p-3 rounded-xl flex justify-between items-center text-xs text-gray-900">
                    <p>
                      ✓ Coupon <strong>{appliedCoupon}</strong> applied (-LKR{" "}
                      {discountAmount.toFixed(0)})
                    </p>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-xs text-gray-700 font-bold underline hover:text-black"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Enter promo code..."
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm border border-black/15 rounded-xl uppercase outline-none bg-white/90 text-gray-950 focus:border-black transition"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCouponClick}
                      disabled={couponLoading || !couponCode}
                      className="bg-black text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition disabled:opacity-40"
                    >
                      {couponLoading ? "..." : "Apply"}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-gray-900 text-xs font-semibold mt-2 bg-black/5 border border-black/10 p-2 rounded-xl">
                    {couponError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Bill Summary */}
          <div className="border-t border-black/10 pt-4 space-y-2 text-xs sm:text-sm text-gray-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-semibold text-gray-900">
                LKR {originalSubtotal.toFixed(0)}
              </span>
            </div>
            {totalProductDiscount > 0 && (
              <div className="flex justify-between font-semibold text-gray-800">
                <span>Offer Discount</span>
                <span>- LKR {totalProductDiscount.toFixed(0)}</span>
              </div>
            )}
            {discountAmount > 0 && (
              <div className="flex justify-between font-semibold text-gray-800">
                <span>Promo ({appliedCoupon})</span>
                <span>- LKR {discountAmount.toFixed(0)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="font-bold text-gray-900">
                {deliveryCharge === 0 ? "FREE" : `LKR ${deliveryCharge.toFixed(0)}`}
              </span>
            </div>

            {dbSettings && cartTotal < dbSettings.freeDeliveryThreshold && (
              <div className="bg-white/80 border border-black/10 p-2.5 rounded-xl text-[11px] text-gray-700 text-center font-semibold">
                Add{" "}
                <span className="font-bold text-black">
                  LKR {(dbSettings.freeDeliveryThreshold - cartTotal).toFixed(0)}
                </span>{" "}
                more for FREE shipping
              </div>
            )}

            <div className="flex justify-between items-center text-base sm:text-lg font-black text-gray-900 border-t border-black/10 pt-3">
              <span>Grand Total</span>
              <span>LKR {finalTotal.toFixed(0)}</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
