// src/lib/account.ts
// Shared types and presentation helpers for the customer account dashboard.

export type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

export type CancellationStatus =
  | "none"
  | "requested"
  | "approved"
  | "rejected"
  | "cancelled"
  | "whatsapp_request";

export interface OrderItem {
  _id: string;
  name: string;
  price: number;
  discountPrice?: number;
  quantity: number;
  image: string;
  description?: string;
}

export interface CustomerOrder {
  _id: string;
  totalAmount: number;
  shippingFee?: number;
  discountAmount?: number;
  couponCode?: string;
  paymentMethod: "COD" | "BankTransfer";
  paymentStatus?: "Pending" | "Completed" | "RefundPending" | "Refunded";
  status: OrderStatus;
  cancellation?: {
    status: CancellationStatus;
    reason?: string;
    comments?: string;
    adminNote?: string;
  };
  deliveryNotes?: string;
  customer?: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city?: string;
    postalCode?: string;
    notes?: string;
  };
  createdAt: string;
  items: OrderItem[];
}

export const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export const ORDER_FILTERS = ["All", ...ORDER_STATUSES] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

export const HAPPY_PROGRESS: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
];

export function formatOrderId(id: string): string {
  return `#${id.slice(-8).toUpperCase()}`;
}

export function formatLKR(amount: number): string {
  return `LKR ${Number(amount || 0).toLocaleString("en-LK")}`;
}

export function formatDate(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-LK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function statusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "Pending":
      return "border-gray-200 bg-white text-gray-700";
    case "Confirmed":
      return "border-gray-300 bg-gray-100 text-gray-900";
    case "Processing":
      return "border-gray-800 bg-gray-900 text-white";
    case "Shipped":
      return "border-black bg-black text-white";
    case "Delivered":
      return "border-black bg-black text-white";
    case "Cancelled":
      return "border-gray-200 bg-gray-100 text-gray-400";
    default:
      return "border-gray-200 bg-white text-gray-700";
  }
}

export function statusDotClass(status: OrderStatus): string {
  switch (status) {
    case "Pending":
      return "bg-gray-400";
    case "Confirmed":
      return "bg-gray-700";
    case "Processing":
      return "bg-white";
    case "Shipped":
      return "bg-white";
    case "Delivered":
      return "bg-white";
    case "Cancelled":
      return "bg-gray-400";
    default:
      return "bg-gray-400";
  }
}

export function orderProgressIndex(status: OrderStatus): number {
  return HAPPY_PROGRESS.indexOf(status);
}

export function isOrderCancellable(order: CustomerOrder): boolean {
  if (!["Pending", "Confirmed", "Processing"].includes(order.status)) return false;
  const cancellation = order.cancellation?.status || "none";
  return !["requested", "approved", "cancelled"].includes(cancellation);
}

export function profileCompletion(user: {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
} | null): number {
  if (!user) return 0;
  const fields = [user.name, user.email, user.phone, user.address, user.city, user.postalCode];
  const filled = fields.filter((value) => Boolean(value && String(value).trim())).length;
  return Math.round((filled / fields.length) * 100);
}

export function cancellationLabel(status: CancellationStatus): string {
  switch (status) {
    case "requested":
      return "Cancellation pending";
    case "approved":
      return "Cancellation approved";
    case "rejected":
      return "Cancellation declined";
    case "cancelled":
      return "Cancelled";
    case "whatsapp_request":
      return "WhatsApp request sent";
    default:
      return "";
  }
}
