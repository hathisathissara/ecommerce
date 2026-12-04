// src/lib/orderLookup.ts
// Shared, server-side order lookup + ownership verification helpers.
//
// Security rules:
// - Authenticated lookups always use the session user id / email from the JWT.
// - Guest lookups always require the checkout phone number.
// - A mismatch and a missing order return the exact same "not found" response so
//   customers can never discover another customer's order number.
import User from "@/models/User";
import Order from "@/models/Order";
import type { CustomerSession } from "@/lib/customerSession";
import { phonesMatch } from "@/lib/orderCancellation";

export const ORDER_NOT_FOUND_MESSAGE =
  "Order not found. Please check your order number and try again.";
export const ORDER_NUMBER_REQUIRED_MESSAGE = "Please enter your order number.";
export const GUEST_PHONE_REQUIRED_MESSAGE =
  "Please enter the phone number used during checkout.";

export type CancellationMode = "direct" | "request" | "not_eligible";

export interface CancellationEligibility {
  canCancel: boolean;
  mode: CancellationMode;
  message: string;
}

export interface LookupOrderItem {
  _id?: string;
  name?: string;
  price?: number;
  discountPrice?: number;
  quantity?: number;
  image?: string;
  description?: string;
}

export interface LookupOrder {
  _id: string;
  user?: string | null;
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  totalAmount?: number;
  shippingFee?: number;
  discountAmount?: number;
  couponCode?: string;
  createdAt?: Date | string;
  items?: LookupOrderItem[];
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
  };
  cancellation?: {
    status?: string;
    reason?: string;
    comments?: string;
    adminNote?: string;
  };
}

export type OrderLookupResult =
  | { ok: true; order: LookupOrder }
  | { ok: false; status: number; error: string };

export function normalizeOrderNumber(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/^#/, "")
    .trim();
}

export function formatOrderNumber(orderId: string): string {
  return `#${String(orderId).slice(-8).toUpperCase()}`;
}

export function getCancellationEligibility(order: {
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  cancellation?: { status?: string };
}): CancellationEligibility {
  const status = order.status || "Pending";
  const cancelStatus = order.cancellation?.status || "none";

  if (status === "Cancelled" || cancelStatus === "cancelled") {
    return {
      canCancel: false,
      mode: "not_eligible",
      message: "This order has already been cancelled.",
    };
  }

  if (cancelStatus === "requested") {
    return {
      canCancel: false,
      mode: "not_eligible",
      message: "A cancellation request is already pending admin review.",
    };
  }

  if (cancelStatus === "approved") {
    return {
      canCancel: false,
      mode: "not_eligible",
      message: "This cancellation has already been approved.",
    };
  }

  if (!["Pending", "Confirmed", "Processing"].includes(status)) {
    return {
      canCancel: false,
      mode: "not_eligible",
      message: `Orders with status "${status}" cannot be cancelled online. Please contact Support for assistance.`,
    };
  }

  const isPaidBankTransfer =
    order.paymentMethod === "BankTransfer" && order.paymentStatus === "Completed";

  if (isPaidBankTransfer) {
    return {
      canCancel: true,
      mode: "request",
      message:
        "Your Bank Transfer payment is completed. This will submit a cancellation request for admin review and manual refund processing.",
    };
  }

  return {
    canCancel: true,
    mode: "direct",
    message:
      order.paymentMethod === "BankTransfer"
        ? "Your Bank Transfer payment is still pending. The seller can process this cancellation directly."
        : "This order is eligible for cancellation before it is shipped.",
  };
}

async function resolveUserEmail(session: CustomerSession): Promise<string> {
  const dbUser = await User.findById(session.id).select("email");
  return (dbUser?.email || session.email || "").toLowerCase().trim();
}

function isOrderOwnedByUser(order: LookupOrder, session: CustomerSession, email: string): boolean {
  if (order.user && order.user.toString() === session.id) return true;
  const orderEmail = (order.customer?.email || "").toLowerCase().trim();
  return Boolean(email && orderEmail && orderEmail === email);
}

/**
 * Resolve an order number for the current customer.
 *
 * Accepts either the full Mongo ObjectId or the short 6-12 hex suffix shown in
 * the UI ("#ABCD1234"). Ownership is always verified server-side.
 */
export async function resolveOrderForCustomer(
  rawOrderNumber: unknown,
  session: CustomerSession | null,
  phone = ""
): Promise<OrderLookupResult> {
  const orderNumber = normalizeOrderNumber(rawOrderNumber);

  if (!orderNumber) {
    return { ok: false, status: 400, error: ORDER_NUMBER_REQUIRED_MESSAGE };
  }

  const isFullId = /^[0-9a-fA-F]{24}$/.test(orderNumber);
  const isShortId = /^[0-9a-fA-F]{6,12}$/.test(orderNumber);

  if (!isFullId && !isShortId) {
    return { ok: false, status: 404, error: ORDER_NOT_FOUND_MESSAGE };
  }

  if (!session && !phone.trim()) {
    return { ok: false, status: 400, error: GUEST_PHONE_REQUIRED_MESSAGE };
  }

  let order: LookupOrder | null = null;

  if (isFullId) {
    order = (await Order.findById(orderNumber).lean()) as LookupOrder | null;
  } else if (session) {
    const email = await resolveUserEmail(session);
    const ownerFilter = email
      ? { $or: [{ user: session.id }, { "customer.email": email }] }
      : { user: session.id };

    const candidates = (await Order.find(ownerFilter)
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()) as LookupOrder[];

    const suffix = orderNumber.toLowerCase();
    order =
      candidates.find((candidate) =>
        String(candidate._id).toLowerCase().endsWith(suffix)
      ) || null;
  } else {
    // Guests can only resolve a short order number when the checkout phone
    // number also matches. Try a phone-scoped query first (fast + covers older
    // orders), then fall back to a bounded recent scan for unusual formats.
    const digits = phone.replace(/[^\d]/g, "");
    const last9 = digits.slice(-9);
    const variants = new Set<string>();
    if (phone.trim()) variants.add(phone.trim());
    if (digits) {
      variants.add(digits);
      variants.add(`+${digits}`);
      if (digits.length > 9) {
        variants.add(last9);
        variants.add(`0${last9}`);
      }
    }
    const phoneFilters = [...variants]
      .filter(Boolean)
      .map((value) => ({ "customer.phone": value }));

    const suffix = orderNumber.toLowerCase();
    const matchesSuffix = (candidate: LookupOrder) =>
      String(candidate._id).toLowerCase().endsWith(suffix) &&
      phonesMatch(candidate.customer?.phone || "", phone);

    let candidates = phoneFilters.length
      ? ((await Order.find({ $or: phoneFilters })
          .sort({ createdAt: -1 })
          .limit(1000)
          .lean()) as LookupOrder[])
      : [];

    order = candidates.find(matchesSuffix) || null;

    if (!order) {
      candidates = (await Order.find({})
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean()) as LookupOrder[];
      order = candidates.find(matchesSuffix) || null;
    }
  }

  if (!order) {
    return { ok: false, status: 404, error: ORDER_NOT_FOUND_MESSAGE };
  }

  if (session) {
    const email = await resolveUserEmail(session);
    if (!isOrderOwnedByUser(order, session, email)) {
      // Never reveal that this order exists for somebody else.
      return { ok: false, status: 404, error: ORDER_NOT_FOUND_MESSAGE };
    }
  } else if (!phonesMatch(order.customer?.phone || "", phone)) {
    return { ok: false, status: 404, error: ORDER_NOT_FOUND_MESSAGE };
  }

  return { ok: true, order };
}

export function serializeVerifiedOrder(order: LookupOrder) {
  const items = Array.isArray(order.items) ? order.items : [];

  return {
    _id: String(order._id),
    orderNumber: formatOrderNumber(String(order._id)),
    createdAt: order.createdAt || null,
    status: order.status || "Pending",
    paymentMethod: order.paymentMethod || "COD",
    paymentStatus: order.paymentStatus || "Pending",
    totalAmount: Number(order.totalAmount || 0),
    shippingFee: Number(order.shippingFee || 0),
    discountAmount: Number(order.discountAmount || 0),
    couponCode: order.couponCode || "",
    items: items.map((item) => ({
      _id: item._id || "",
      name: item.name || "Item",
      price: Number(item.price || 0),
      discountPrice:
        typeof item.discountPrice === "number" ? item.discountPrice : undefined,
      quantity: Number(item.quantity || 0),
      image: item.image || "",
    })),
    customer: {
      name: order.customer?.name || "Customer",
      phone: order.customer?.phone || "",
    },
    cancellation: {
      status: order.cancellation?.status || "none",
      reason: order.cancellation?.reason || "",
      comments: order.cancellation?.comments || "",
      adminNote: order.cancellation?.adminNote || "",
    },
  };
}
