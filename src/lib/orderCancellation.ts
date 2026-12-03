// src/lib/orderCancellation.ts
import mongoose from "mongoose";
import Order from "@/models/Order";
import Product from "@/models/Product";

export const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery takes too long",
  "Ordered the wrong product",
  "Changed my mind",
  "Other",
] as const;

const ELIGIBLE_STATUSES = new Set(["Pending", "Confirmed", "Processing"]);

// In-memory rate limiter for guest order lookup & cancellation verification
const verificationAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkVerificationRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000; // 5 minutes
  const maxAttempts = 15;

  const entry = verificationAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    verificationAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count += 1;
  return { allowed: true };
}

export function normalizePhone(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  // Handle Sri Lankan local (077...) vs international (9477...) formats
  if (digits.startsWith("94") && digits.length >= 11) {
    return digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length >= 10) {
    return digits.slice(1);
  }
  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  return na.length >= 7 && nb.length >= 7 && na === nb;
}

export function isOrderEligibleForCancellation(order: {
  status?: string;
  cancellation?: { status?: string };
}): boolean {
  if (!order?.status || !ELIGIBLE_STATUSES.has(order.status)) {
    return false;
  }
  const cancelStatus = order.cancellation?.status || "none";
  if (
    cancelStatus === "requested" ||
    cancelStatus === "approved" ||
    cancelStatus === "cancelled"
  ) {
    return false;
  }
  return true;
}

/**
 * Atomically restores product/variant stock at most once per order.
 */
export async function restoreOrderStockOnce(orderId: string): Promise<boolean> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) return false;

  const claimedOrder = await Order.findOneAndUpdate(
    { _id: orderId, stockRestored: { $ne: true } },
    { $set: { stockRestored: true } },
    { new: true }
  );

  if (!claimedOrder) {
    return false; // Already restored or order not found
  }

  for (const item of claimedOrder.items || []) {
    if (
      typeof item._id === "string" &&
      (item._id.startsWith("gift-box-") || item._id.startsWith("custom-gift-"))
    ) {
      continue;
    }

    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;

    const parts = String(item._id).split("-");
    const prodId = parts[0];
    if (!mongoose.Types.ObjectId.isValid(prodId)) continue;

    const size = parts.length > 1 && parts[1] ? parts[1] : undefined;
    const color = parts.length > 2 && parts[2] ? parts[2] : undefined;

    if (size || color) {
      const variantFilter: Record<string, unknown> = { _id: prodId };
      if (size) variantFilter["variants.size"] = size;
      if (color) variantFilter["variants.color"] = color;

      await Product.updateOne(variantFilter, {
        $inc: { "variants.$.stock": qty },
      });
      await Product.updateOne(
        { _id: prodId },
        { $inc: { salesCount: -qty } }
      );
    } else {
      await Product.updateOne(
        { _id: prodId },
        { $inc: { stock: qty, salesCount: -qty } }
      );
    }
  }

  return true;
}
