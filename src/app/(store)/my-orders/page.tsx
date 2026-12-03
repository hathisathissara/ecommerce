// src/app/(store)/my-orders/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import CancelOrderModal from "@/components/CancelOrderModal";

interface OrderType {
  _id: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus?: "Pending" | "Completed" | "RefundPending" | "Refunded";
  status: "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
  cancellation?: {
    status: "none" | "requested" | "approved" | "rejected" | "cancelled" | "whatsapp_request";
    reason?: string;
    comments?: string;
    adminNote?: string;
  };
  createdAt: string;
  items: Array<{
    _id: string;
    name: string;
    price: number;
    quantity: number;
    image: string;
    description?: string;
  }>;
}

const STATUS_FILTERS: Array<"All" | OrderType["status"]> = [
  "All",
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export default function CustomerOrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [orders, setOrders] = useState<OrderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"All" | OrderType["status"]>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [cancelTarget, setCancelTarget] = useState<OrderType | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch("/api/user/orders");
        if (res.ok) {
          const data = await res.json();
          setOrders(data);
        }
      } catch (err) {
        console.error("Failed to load orders", err);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchOrders();
    }
  }, [user]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (!q) return true;
      const matchesId =
        o._id.toLowerCase().includes(q) ||
        o._id.slice(-8).toLowerCase().includes(q);
      const matchesItem = o.items.some((item) =>
        item.name.toLowerCase().includes(q)
      );
      return matchesId || matchesItem;
    });
  }, [orders, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.status === "Pending" || o.status === "Processing").length;
    const shipped = orders.filter((o) => o.status === "Shipped").length;
    return { total: orders.length, active, shipped };
  }, [orders]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
          <p className="text-xs font-medium text-gray-400">Loading Your Orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-screen space-y-6">
      {/* Top Account Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-2xl">
          <Link
            href="/profile"
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-black transition"
          >
            Profile & Address
          </Link>
          <Link
            href="/my-orders"
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-black shadow-sm transition"
          >
            My Orders
          </Link>
          <Link
            href="/support"
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-black transition"
          >
            Support
          </Link>
        </div>
        <Link
          href="/products"
          className="text-xs font-bold text-gray-500 hover:text-black transition"
        >
          Browse Shop ➔
        </Link>
      </div>

      {/* Header & Quick Stats */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            My Orders
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Track your order progress, review purchased items, and check delivery status.
          </p>
        </div>

        {orders.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-gray-400 uppercase">Total</p>
              <p className="text-base font-black text-gray-900">{stats.total}</p>
            </div>
            <div className="bg-amber-50/70 border border-amber-100 rounded-2xl px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-amber-700 uppercase">In Progress</p>
              <p className="text-base font-black text-amber-800">{stats.active}</p>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Shipped</p>
              <p className="text-base font-black text-emerald-800">{stats.shipped}</p>
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-black text-white text-xs font-bold">
          ✓ {notice}
        </div>
      )}

      {/* Search + Status Filter Pills */}
      {orders.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order # or product name..."
              className="w-full sm:max-w-md bg-white border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-black transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="sm:hidden absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-gray-500"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              const count =
                status === "All"
                  ? orders.length
                  : orders.filter((o) => o.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    active
                      ? "bg-black text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {status} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-24 bg-gray-50 rounded-3xl border border-gray-100 space-y-4">
          <span className="text-5xl block">🛍️</span>
          <h3 className="text-base font-bold text-gray-800">You haven&apos;t placed any orders yet.</h3>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            Browse our luxury perfumes, cosmetics, and apparel collection to find something special.
          </p>
          <Link
            href="/products"
            className="inline-block bg-black text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition"
          >
            Start Shopping
          </Link>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-3xl border border-gray-100 space-y-2">
          <p className="text-sm font-bold text-gray-700">
            {searchQuery.trim()
              ? `No orders matching "${searchQuery.trim()}"`
              : `No ${statusFilter} orders found`}
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("All");
              setSearchQuery("");
            }}
            className="text-xs font-bold text-black underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => {
            const progressSteps: Array<OrderType["status"]> = [
              "Pending",
              "Confirmed",
              "Processing",
              "Shipped",
              "Delivered",
            ];
            const stepIndex = progressSteps.indexOf(order.status) + 1;

            return (
              <div
                key={order._id}
                className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-5 hover:border-gray-200 transition"
              >
                {/* Order Top Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gray-100 pb-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">Order</span>
                      <span className="font-mono text-gray-500 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
                        #{order._id.slice(-8).toUpperCase()}
                      </span>
                    </div>
                    <p className="text-gray-400">
                      Placed on{" "}
                      {new Date(order.createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        order.status === "Pending"
                          ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                          : order.status === "Processing"
                          ? "bg-blue-50 text-blue-700 border border-blue-200/60"
                          : order.status === "Shipped"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          : "bg-red-50 text-red-700 border border-red-200/60"
                      }`}
                    >
                      {order.status}
                    </span>
                    {order.status === "Shipped" && (
                      <Link
                        href={`/track-order?id=${order._id}`}
                        className="bg-black text-white px-4 py-1.5 rounded-xl font-bold text-[11px] hover:bg-gray-800 transition"
                      >
                        Track Order ➔
                      </Link>
                    )}
                  </div>
                </div>

                {/* 5-Step Progress Bar for Active Orders */}
                {order.status !== "Cancelled" && (
                  <div className="grid grid-cols-5 gap-2 text-[10px] font-bold">
                    {["Pending", "Confirmed", "Packing", "Shipped", "Delivered"].map((label, idx) => {
                      const active = stepIndex >= idx + 1;
                      return (
                        <div key={label} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              active ? "bg-black" : "bg-gray-100"
                            }`}
                          />
                          <p className={active ? "text-gray-900" : "text-gray-400"}>{label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items List */}
                <div className="divide-y divide-gray-50">
                  {order.items.map((item) => (
                    <div key={item._id} className="py-3 flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 relative flex-shrink-0">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="font-bold text-sm text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          Qty: {item.quantity} × LKR {item.price.toLocaleString()}
                        </p>
                        {item.description && (
                          <p className="text-[11px] bg-pink-50 text-pink-700 p-2 rounded-xl mt-1.5 whitespace-pre-line leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <span className="font-black text-sm text-gray-900 flex-shrink-0">
                        LKR {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Order Bottom Summary */}
                <div className="flex flex-wrap justify-between items-center gap-3 border-t border-gray-100 pt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-500 bg-gray-50 px-3 py-1 rounded-lg border border-gray-100">
                      {order.paymentMethod === "COD" ? "💵 Cash on Delivery" : "🏦 Bank Transfer"} •{" "}
                      {order.paymentStatus || "Pending"}
                    </span>
                    {order.cancellation?.status && order.cancellation.status !== "none" && (
                      <span className="font-bold uppercase text-[10px] px-2.5 py-1 rounded-full bg-gray-100 text-gray-800">
                        Cancel: {order.cancellation.status.replace("_", " ")}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {(order.status === "Pending" ||
                      order.status === "Confirmed" ||
                      order.status === "Processing") &&
                      order.cancellation?.status !== "requested" &&
                      order.cancellation?.status !== "approved" &&
                      order.cancellation?.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order)}
                          className="border border-black text-black px-3.5 py-1.5 rounded-xl font-bold text-[11px] hover:bg-black hover:text-white transition"
                        >
                          Cancel Order
                        </button>
                      )}
                    <span className="text-base font-black text-gray-900">
                      Total: LKR {order.totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cancelTarget && (
        <CancelOrderModal
          orderId={cancelTarget._id}
          isPaidBankTransfer={
            cancelTarget.paymentMethod === "BankTransfer" &&
            cancelTarget.paymentStatus === "Completed"
          }
          onClose={() => setCancelTarget(null)}
          onSuccess={(res) => {
            setCancelTarget(null);
            setNotice(res.message);
            const updated = res.order as OrderType;
            setOrders((prev) =>
              prev.map((o) => (o._id === updated._id ? { ...o, ...updated } : o))
            );
          }}
        />
      )}
    </div>
  );
}
