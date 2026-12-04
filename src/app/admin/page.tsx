import connectDB from "@/lib/db";
import Product from "@/models/Product";
import Order from "@/models/Order";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Box,
  CircleDollarSign,
  Package,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";

export const revalidate = 5;

const currency = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });
const variantsCount = { $size: { $ifNull: ["$variants", []] } };
const stockAlertQuery = {
  $or: [
    {
      $expr: {
        $and: [
          { $eq: [variantsCount, 0] },
          { $lte: ["$stock", { $ifNull: ["$lowStockAlert", 5] }] },
        ],
      },
    },
    {
      $expr: {
        $gt: [
          {
            $size: {
              $filter: {
                input: { $ifNull: ["$variants", []] },
                as: "variant",
                cond: {
                  $lte: ["$$variant.stock", { $ifNull: ["$lowStockAlert", 5] }],
                },
              },
            },
          },
          0,
        ],
      },
    },
  ],
};

function getTrendPath(values: number[], width: number, height: number) {
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => {
    const x = 12 + (index * (width - 24)) / Math.max(values.length - 1, 1);
    const y = height - 12 - (value / max) * (height - 28);
    return [x, y] as const;
  });
  return {
    line: points.map(([x, y]) => `${x},${y}`).join(" "),
    area: `12,${height - 12} ${points.map(([x, y]) => `${x},${y}`).join(" ")} ${width - 12},${height - 12}`,
  };
}

export default async function AdminDashboard() {
  await connectDB();

  const trendStart = new Date();
  trendStart.setUTCHours(0, 0, 0, 0);
  trendStart.setUTCDate(trendStart.getUTCDate() - 6);

  const [productCount, orderStats, revenueStats, recentOrders, lowStockCount, lowStockProducts, outOfStockCount, trendRows, topProducts] =
    await Promise.all([
      Product.countDocuments(),
      Order.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Order.aggregate<{ _id: null; revenue: number }>([
        { $match: { status: { $ne: "Cancelled" } } },
        { $group: { _id: null, revenue: { $sum: "$totalAmount" } } },
      ]),
      Order.find()
        .select("customer.name totalAmount paymentMethod status createdAt")
        .sort({ createdAt: -1 })
        .limit(7)
        .lean(),
      Product.countDocuments(stockAlertQuery),
      Product.find(stockAlertQuery)
        .select("name stock images variants lowStockAlert")
        .sort({ stock: 1 })
        .limit(8)
        .lean(),
      Product.countDocuments({
        $or: [
          {
            $expr: {
              $and: [{ $eq: [variantsCount, 0] }, { $lte: ["$stock", 0] }],
            },
          },
          { variants: { $elemMatch: { stock: { $lte: 0 } } } },
        ],
      }),
      Order.aggregate<{ _id: string; revenue: number }>([
        {
          $match: {
            status: { $ne: "Cancelled" },
            createdAt: { $gte: trendStart },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" },
            },
            revenue: { $sum: "$totalAmount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate<{ _id: string; quantity: number; revenue: number }>([
        { $match: { status: { $ne: "Cancelled" } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.name",
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
          },
        },
        { $sort: { quantity: -1, revenue: -1 } },
        { $limit: 5 },
      ]),
    ]);

  const ordersByStatus = new Map(orderStats.map((row) => [row._id, row.count]));
  const totalOrders = orderStats.reduce((sum, row) => sum + row.count, 0);
  const totalRevenue = revenueStats[0]?.revenue || 0;
  const trendByDate = new Map(trendRows.map((row) => [row._id, row.revenue]));
  const salesTrend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(trendStart);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date,
      label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(date),
      revenue: trendByDate.get(key) || 0,
    };
  });
  const chart = getTrendPath(salesTrend.map((day) => day.revenue), 600, 174);
  const maxTrendRevenue = Math.max(...salesTrend.map((day) => day.revenue), 0);
  const statusSummary = [
    { label: "Pending", count: ordersByStatus.get("Pending") || 0, color: "bg-amber-400" },
    { label: "Processing", count: ordersByStatus.get("Processing") || 0, color: "bg-neutral-700" },
    { label: "Shipped", count: ordersByStatus.get("Shipped") || 0, color: "bg-neutral-500" },
    { label: "Delivered", count: ordersByStatus.get("Delivered") || 0, color: "bg-neutral-300" },
  ];

  const statCards = [
    {
      label: "Gross revenue",
      value: `LKR ${currency.format(totalRevenue)}`,
      detail: "All orders excluding cancelled",
      icon: CircleDollarSign,
      href: "/admin/orders",
    },
    {
      label: "Total orders",
      value: totalOrders.toLocaleString(),
      detail: `${(ordersByStatus.get("Pending") || 0).toLocaleString()} awaiting action`,
      icon: ShoppingBag,
      href: "/admin/orders",
    },
    {
      label: "Products",
      value: productCount.toLocaleString(),
      detail: "Items in your catalog",
      icon: Package,
      href: "/admin/products",
    },
    {
      label: "Stock alerts",
      value: lowStockCount.toLocaleString(),
      detail: outOfStockCount
        ? `${outOfStockCount.toLocaleString()} product(s) out of stock`
        : "Inventory levels to review",
      icon: Box,
      href: "#stock-alerts",
      urgent: outOfStockCount > 0,
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 sm:py-8">
      <section className="flex flex-col justify-between gap-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-7">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
            Store overview
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Good to see you.
          </h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-neutral-500 sm:text-sm">
            A live snapshot of sales, orders, and inventory across your store.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-neutral-950 px-4 text-xs font-bold text-white transition hover:bg-neutral-700"
          >
            <Package size={15} />
            Add product
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:border-neutral-400 hover:text-neutral-950"
          >
            View orders
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`group rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                card.urgent ? "border-neutral-950" : "border-neutral-200"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                    {card.label}
                  </p>
                  <p className="mt-3 break-words text-2xl font-black tracking-tight text-neutral-950">
                    {card.value}
                  </p>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-neutral-100 text-neutral-700">
                  <Icon size={17} strokeWidth={1.8} />
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium text-neutral-500">{card.detail}</span>
                <ArrowUpRight
                  size={14}
                  className="shrink-0 text-neutral-300 transition group-hover:text-neutral-900"
                />
              </div>
            </Link>
          );
        })}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
                Sales analytics
              </p>
              <h3 className="mt-1 text-lg font-black tracking-tight text-neutral-950">
                Last 7 days
              </h3>
            </div>
            <div className="rounded-lg bg-neutral-100 px-3 py-1.5 text-[10px] font-bold text-neutral-600">
              LKR {currency.format(maxTrendRevenue)} peak
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center gap-2">
              <TrendingUp size={15} className="text-neutral-500" />
              <span className="text-2xl font-black tracking-tight text-neutral-950">
                LKR {currency.format(salesTrend.reduce((sum, day) => sum + day.revenue, 0))}
              </span>
              <span className="text-[10px] font-medium text-neutral-400">total sales</span>
            </div>
            <div className="w-full overflow-hidden">
              <svg
                viewBox="0 0 600 174"
                role="img"
                aria-label="Sales revenue trend for the last seven days"
                className="h-40 w-full overflow-visible"
                preserveAspectRatio="none"
              >
                {[42, 84, 126].map((y) => (
                  <line
                    key={y}
                    x1="12"
                    x2="588"
                    y1={y}
                    y2={y}
                    stroke="#ededee"
                    strokeDasharray="3 5"
                  />
                ))}
                <polygon points={chart.area} fill="url(#salesFill)" />
                <polyline
                  points={chart.line}
                  fill="none"
                  stroke="#171717"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#171717" stopOpacity=".13" />
                    <stop offset="100%" stopColor="#171717" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="flex justify-between px-1 text-[9px] font-semibold text-neutral-400">
                {salesTrend.map((day) => (
                  <span key={day.label + day.date.toISOString()}>{day.label}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
            Order pipeline
          </p>
          <h3 className="mt-1 text-lg font-black tracking-tight text-neutral-950">By status</h3>
          <div className="mt-5 space-y-4">
            {statusSummary.map((status) => {
              const share = totalOrders ? Math.round((status.count / totalOrders) * 100) : 0;
              return (
                <div key={status.label}>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-2 font-semibold text-neutral-600">
                      <span className={`h-2 w-2 rounded-full ${status.color}`} />
                      {status.label}
                    </span>
                    <span className="font-bold text-neutral-900">{status.count.toLocaleString()}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className={`h-full rounded-full ${status.color}`}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Link
            href="/admin/orders"
            className="mt-6 inline-flex items-center gap-1.5 text-[10px] font-bold text-neutral-500 transition hover:text-neutral-950"
          >
            Review all orders <ArrowRight size={13} />
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
                Latest activity
              </p>
              <h3 className="mt-1 text-sm font-black text-neutral-950">Recent orders</h3>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-[10px] font-bold text-neutral-500 hover:text-neutral-950"
            >
              View all <ArrowRight size={13} />
            </Link>
          </div>
          {recentOrders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr>
                    <th className="px-5 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400 sm:px-6">
                      Customer
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Payment
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr
                      key={order._id.toString()}
                      className="border-b border-neutral-100 last:border-0"
                    >
                      <td className="px-5 py-3.5 sm:px-6">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-[10px] font-black uppercase text-neutral-600">
                            {order.customer?.name?.slice(0, 1) || "?"}
                          </span>
                          <div>
                            <p className="max-w-40 truncate text-[11px] font-bold text-neutral-800">
                              {order.customer?.name || "Customer"}
                            </p>
                            <p className="mt-0.5 text-[9px] text-neutral-400">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[10px] font-medium text-neutral-500">
                        {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-bold text-neutral-800">
                        LKR {currency.format(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-[9px] font-bold text-neutral-700">
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center text-xs text-neutral-400">
              Your recent orders will appear here.
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
                Best sellers
              </p>
              <h3 className="mt-1 text-sm font-black text-neutral-950">Top products</h3>
            </div>
            <Link
              href="/admin/products"
              className="text-[10px] font-bold text-neutral-500 hover:text-neutral-950"
            >
              Catalog
            </Link>
          </div>
          {topProducts.length ? (
            <ol className="divide-y divide-neutral-100">
              {topProducts.map((product, index) => (
                <li key={product._id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-neutral-100 text-[10px] font-black text-neutral-500">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-neutral-800">{product._id}</p>
                    <p className="mt-0.5 text-[9px] text-neutral-400">
                      {product.quantity.toLocaleString()} sold
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-[10px] font-bold text-neutral-700">
                    LKR {currency.format(product.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="px-5 py-12 text-center text-xs text-neutral-400">
              Product sales will appear here.
            </div>
          )}
        </div>
      </section>

      <section
        id="stock-alerts"
        className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
              Inventory
            </p>
            <h3 className="mt-1 text-sm font-black text-neutral-950">
              Stock alerts <span className="text-neutral-400">({lowStockCount})</span>
            </h3>
          </div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-[10px] font-bold text-neutral-500 hover:text-neutral-950"
          >
            Manage inventory <ArrowRight size={13} />
          </Link>
        </div>
        {lowStockProducts.length ? (
          <ul className="divide-y divide-neutral-100">
            {lowStockProducts.map((product) => {
              const threshold = product.lowStockAlert || 5;
              const variants: Array<{ stock: number }> = product.variants || [];
              const variantAlerts = variants.filter((variant) => variant.stock <= threshold);
              const isOut = variants.length
                ? variantAlerts.some((variant) => variant.stock <= 0)
                : product.stock <= 0;
              return (
                <li key={product._id.toString()}>
                  <Link
                    href={`/admin/products/${product._id.toString()}/edit`}
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-neutral-50 sm:px-6"
                  >
                    <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
                      {product.images?.[0] && (
                        <Image
                          src={product.images[0]}
                          alt=""
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-bold text-neutral-800">
                        {product.name}
                      </span>
                      <span className="mt-1 block text-[9px] text-neutral-400">
                        {variants.length
                          ? `${variantAlerts.length} low-stock variant(s)`
                          : `${product.stock} in stock`}
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold ${
                        isOut ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {isOut ? <ArrowDownRight size={12} /> : null}
                      {isOut ? "Out of stock" : "Low stock"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-6 py-10 text-center text-xs text-neutral-400">
            All tracked stock levels are healthy.
          </div>
        )}
      </section>
    </div>
  );
}
