"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";

interface OrderType {
  _id: string;
  customer: { name: string; email: string; phone: string; address: string };
  totalAmount: number;
  paymentMethod: string;
  paymentStatus?: "Pending" | "Completed" | "RefundPending" | "Refunded";
  status: "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
  cancellation?: {
    status: "none" | "requested" | "approved" | "rejected" | "cancelled" | "whatsapp_request";
    reason?: string;
  };
  createdAt: string;
}

type OrderStatus = "All" | OrderType["status"];
type CancellationStatus = "All" | "requested" | "whatsapp_request" | "approved" | "rejected" | "cancelled";

const ORDER_TABS: OrderStatus[] = [
  "All",
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const STATUS_STYLES: Record<OrderType["status"], string> = {
  Pending: "bg-amber-50 text-amber-800",
  Confirmed: "bg-neutral-100 text-neutral-700",
  Processing: "bg-neutral-900 text-white",
  Shipped: "bg-neutral-200 text-neutral-800",
  Delivered: "bg-neutral-100 text-neutral-500",
  Cancelled: "bg-neutral-100 text-neutral-400",
};

const CANCELLATION_LABELS: Record<Exclude<CancellationStatus, "All">, string> = {
  requested: "Requested",
  whatsapp_request: "WhatsApp request",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Directly cancelled",
};

export default function AdminOrders() {
  const [orders, setOrders] = useState<OrderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<OrderStatus>("All");
  const [cancelFilter, setCancelFilter] = useState<CancellationStatus>("All");
  const router = useRouter();
  const pageSize = 10;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setCurrentPage(1);
      setLoading(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(currentPage),
      limit: String(pageSize),
      status: activeTab,
      cancellationStatus: cancelFilter,
      search: debouncedSearch,
    });

    const loadOrders = async () => {
      try {
        const response = await fetch(`/api/admin/orders?${params}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to load orders.");
        }
        setOrders(data.orders);
        setTotalOrders(data.total);
        setTotalPages(data.totalPages);
        setStatusCounts(data.statusCounts || {});
        setError("");
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error ? loadError.message : "Failed to load orders."
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadOrders();
    return () => controller.abort();
  }, [activeTab, cancelFilter, currentPage, debouncedSearch, retryCount]);

  const allCount = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 sm:px-7 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
            Sales
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Track fulfillment, payments, and cancellation requests.
          </p>
        </div>
        <label className="relative block w-full sm:max-w-xs">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, phone, or order ID"
            aria-label="Search orders by customer, phone, or order ID"
            className="h-10 w-full rounded-xl border border-neutral-200 bg-white pl-9 pr-3 text-xs outline-none transition focus:border-neutral-700"
          />
        </label>
      </div>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-neutral-100 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-sm font-black text-neutral-950">Orders</h2>
            <p className="mt-1 text-[10px] text-neutral-400">
              {loading ? "Updating order list…" : `${totalOrders.toLocaleString()} matching orders`}
            </p>
          </div>
          <label className="flex items-center gap-2 text-[10px] font-semibold text-neutral-500">
            Cancellation
            <select
              value={cancelFilter}
              onChange={(event) => {
                setLoading(true);
                setCancelFilter(event.target.value as CancellationStatus);
                setCurrentPage(1);
              }}
              className="h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-[10px] font-semibold text-neutral-700"
            >
              <option value="All">All requests</option>
              {Object.entries(CANCELLATION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-neutral-100 px-4 pt-3 sm:px-6">
          {ORDER_TABS.map((tab) => {
            const count =
              tab === "All"
                ? allCount
                : statusCounts[tab] || 0;
            const selected = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setActiveTab(tab);
                  setCurrentPage(1);
                }}
                aria-pressed={selected}
                className={`mb-[-1px] inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[10px] font-bold transition ${
                  selected
                    ? "border-neutral-950 text-neutral-950"
                    : "border-transparent text-neutral-400 hover:text-neutral-700"
                }`}
              >
                {tab}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                    selected ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mx-4 mt-4 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-700 sm:mx-6">
            <p role="alert">{error}</p>
            <button
              type="button"
              onClick={() => {
                setError("");
                setLoading(true);
                setRetryCount((count) => count + 1);
              }}
              className="mt-2 font-bold underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        )}

        <div className="relative min-h-56">
          {loading && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-white/75 text-xs font-semibold text-neutral-400 backdrop-blur-[1px]">
              Loading orders…
            </div>
          )}
          {orders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[790px] text-left">
                <thead>
                  <tr>
                    <th className="px-5 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400 sm:px-6">
                      Order
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Customer
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Date
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Payment
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Total
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Status
                    </th>
                    <th className="px-5 py-3 text-right text-[9px] font-bold uppercase tracking-wider text-neutral-400 sm:px-6">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id} className="border-b border-neutral-100 last:border-0">
                      <td className="px-5 py-3.5 font-mono text-[10px] font-bold text-neutral-500 sm:px-6">
                        #{order._id.slice(-8).toUpperCase()}
                      </td>
                      <td className="max-w-48 px-4 py-3.5">
                        <p className="truncate text-[11px] font-bold text-neutral-800">
                          {order.customer?.name || "Customer"}
                        </p>
                        <p className="mt-0.5 text-[9px] text-neutral-400">
                          {order.customer?.phone || "No phone"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[10px] text-neutral-500">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[10px] font-semibold text-neutral-700">
                          {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer"}
                        </p>
                        <p className="mt-0.5 text-[9px] text-neutral-400">
                          {order.paymentStatus || "Pending"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[10px] font-bold text-neutral-800">
                        LKR {order.totalAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${STATUS_STYLES[order.status]}`}
                          >
                            {order.status}
                          </span>
                          {order.cancellation?.status &&
                            order.cancellation.status !== "none" && (
                              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[8px] font-bold text-neutral-500">
                                {order.cancellation.status.replace("_", " ")}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right sm:px-6">
                        <button
                          type="button"
                          onClick={() => router.push(`/admin/orders/${order._id}`)}
                          className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[9px] font-bold text-neutral-600 transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white"
                        >
                          View <ArrowRight size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : !loading && !error ? (
            <div className="grid min-h-56 place-items-center px-6 text-center">
              <div>
                <p className="text-sm font-bold text-neutral-700">No orders found</p>
                <p className="mt-1 text-xs text-neutral-400">
                  Try changing your search or filters.
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-t border-neutral-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[10px] font-medium text-neutral-400">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setCurrentPage((page) => Math.max(1, page - 1));
              }}
              className="h-9 rounded-lg border border-neutral-200 px-3 text-[10px] font-bold text-neutral-600 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages || loading}
              onClick={() => {
                setLoading(true);
                setCurrentPage((page) => Math.min(totalPages, page + 1));
              }}
              className="h-9 rounded-lg border border-neutral-200 px-3 text-[10px] font-bold text-neutral-600 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
