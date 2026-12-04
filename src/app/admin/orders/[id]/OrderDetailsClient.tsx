// src/app/admin/orders/[id]/OrderDetailsClient.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

interface OrderType {
  _id: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city?: string;
    postalCode?: string;
    notes?: string;
  };
  deliveryNotes?: string;
  items: Array<{ _id: string; name: string; price: number; discountPrice?: number; quantity: number; image: string; description?: string }>;
  totalAmount: number;
  couponCode?: string;
  discountAmount?: number;
  shippingFee: number;
  paymentMethod: string;
  paymentStatus?: "Pending" | "Completed" | "RefundPending" | "Refunded";
  bankSlip?: string;
  status: "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
  cancellation?: {
    status: "none" | "requested" | "approved" | "rejected" | "cancelled" | "whatsapp_request";
    reason?: string;
    comments?: string;
    requestedAt?: string;
    approvedAt?: string;
    rejectedAt?: string;
    adminNote?: string;
  };
  createdAt: string;
}

interface OrderDetailsClientProps {
  order: OrderType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  settings: any;
}

export default function OrderDetailsClient({ order, settings }: OrderDetailsClientProps) {
  const [status, setStatus] = useState(order.status);
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus || "Pending");
  const [cancellation, setCancellation] = useState(order.cancellation || { status: "none" as const });
  const [adminNote, setAdminNote] = useState(order.cancellation?.adminNote || "");
  const [updating, setUpdating] = useState(false);
  const [notice, setNotice] = useState("");

  // The function of changing the status
  const handleStatusChange = async (newStatus: string) => {
    setUpdating(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order._id, status: newStatus }),
      });

      const data = await res.json();
      if (res.ok) {
        setStatus(data.order?.status || (newStatus as OrderType["status"]));
        if (data.order?.cancellation) setCancellation(data.order.cancellation);
        setNotice(`Order status updated to "${newStatus}".`);
      }
    } catch (err) {
      console.error("Failed to update status", err);
    } finally {
      setUpdating(false);
    }
  };

  const handlePaymentStatusChange = async (newPaymentStatus: string) => {
    setUpdating(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order._id,
          action: "update_payment_status",
          paymentStatus: newPaymentStatus,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPaymentStatus(data.order?.paymentStatus || (newPaymentStatus as typeof paymentStatus));
        setNotice(`Payment status updated to "${newPaymentStatus}".`);
      }
    } catch (err) {
      console.error("Failed to update payment status", err);
    } finally {
      setUpdating(false);
    }
  };

  const handleCancellationAction = async (
    action: "approve_cancellation" | "reject_cancellation" | "mark_refunded"
  ) => {
    setUpdating(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order._id,
          action,
          adminNote,
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setStatus(data.order.status);
        setPaymentStatus(data.order.paymentStatus || paymentStatus);
        setCancellation(data.order.cancellation || cancellation);
        setNotice(data.message || "Cancellation updated.");
      } else if (data.error) {
        setNotice(data.error);
      }
    } catch (err) {
      console.error("Cancellation action failed", err);
    } finally {
      setUpdating(false);
    }
  };

  const subtotal = order.items.reduce((sum, item) => sum + ((item.discountPrice || item.price) * item.quantity), 0);
  const shippingFee = order.shippingFee || 0;
  const totalAmount = order.totalAmount || 0;
  const fulfillmentSteps = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered"] as const;
  const currentStep = fulfillmentSteps.indexOf(status as (typeof fulfillmentSteps)[number]);
  
  let discountAmount = order.discountAmount || 0;
  if (discountAmount === 0 && subtotal + shippingFee > totalAmount) {
    discountAmount = subtotal + shippingFee - totalAmount;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 sm:p-8 print:bg-white print:p-0">
      
      {/* Pint style sheet */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: auto;
            margin: 0mm !important;
          }
          body {
            background-color: white !important;
            color: black !important;
          }
          header, footer, nav, button, .print-hidden, aside {
            display: none !important;
          }
          .print-container {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 20mm !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}} />

      {/* BROWSER DETAILED VIEW (hidden by print:hidden when printing) */}
      <div className="max-w-4xl mx-auto space-y-6 print:hidden">
        
        {/* Back Button & Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <Link href="/admin/orders" className="text-xs font-bold text-gray-400 hover:text-black transition">
              ← Back to All Orders
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-2">Order Summary</h1>
            <p className="text-xs text-gray-400 mt-0.5">Order ID: <span className="font-mono">{order._id}</span></p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="bg-black text-white hover:bg-gray-800 px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition flex items-center gap-1.5 shadow-sm"
            >
              <span>Print Invoice</span> <span>🖨️</span>
            </button>
          </div>
        </div>

        <section
          className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
          aria-label="Order fulfillment progress"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">
                Fulfillment
              </p>
              <h2 className="mt-1 text-sm font-black text-gray-900">Order progress</h2>
            </div>
            <p className="text-[10px] font-medium text-gray-400">
              Placed {new Date(order.createdAt).toLocaleDateString()}
            </p>
          </div>
          {status === "Cancelled" ? (
            <div className="rounded-xl bg-gray-100 px-4 py-3 text-xs font-bold text-gray-700">
              Order cancelled
              {cancellation.status !== "none" && (
                <span className="ml-2 font-medium text-gray-500">
                  · {cancellation.status.replace("_", " ")}
                </span>
              )}
            </div>
          ) : (
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {fulfillmentSteps.map((step, index) => {
                const isComplete = index <= currentStep;
                const isCurrent = index === currentStep;
                return (
                  <li
                    key={step}
                    className="flex items-center gap-2.5 rounded-xl border border-gray-100 p-3 sm:flex-col sm:items-start sm:border-0 sm:p-0"
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-black ${
                        isComplete
                          ? "bg-gray-950 text-white"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        isCurrent ? "text-gray-950" : isComplete ? "text-gray-600" : "text-gray-400"
                      }`}
                    >
                      {step}
                      {isCurrent && <span className="ml-1 font-medium text-gray-400">Current</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Left side (col-span-2): Items & Delivery Info */}
          <div className="md:col-span-2 space-y-6">
            
            {/* Customer Shipping info card */}
            <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Customer & Shipping Information</h2>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold text-gray-500 uppercase">Customer Name</p>
                  <p className="font-semibold text-gray-900 mt-1 text-sm">{order.customer.name}</p>
                </div>
                <div>
                  <p className="font-bold text-gray-500 uppercase">Contact Phone</p>
                  <p className="font-semibold text-gray-900 mt-1 text-sm">{order.customer.phone}</p>
                </div>
                <div className="col-span-2 border-t pt-3">
                  <p className="font-bold text-gray-500 uppercase">Delivery Address</p>
                  <p className="font-semibold text-gray-900 mt-1 text-sm leading-relaxed">
                    {order.customer.address}
                    {order.customer.city ? `, ${order.customer.city}` : ""}
                    {order.customer.postalCode ? ` ${order.customer.postalCode}` : ""}
                  </p>
                  {(order.deliveryNotes || order.customer.notes) && (
                    <p className="text-xs text-gray-600 bg-gray-50 border rounded-xl p-2.5 mt-2">
                      <span className="font-bold">Delivery Note:</span>{" "}
                      {order.deliveryNotes || order.customer.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Items Card */}
            <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Items Ordered</h2>
              <div className="divide-y divide-gray-100">
                {order.items.map((item) => (
                  <div key={item._id} className="py-4 flex gap-4 items-center">
                    <Image src={item.image} alt="" width={56} height={56} className="w-14 h-14 object-cover rounded-xl border flex-shrink-0" />
                    <div className="flex-grow min-w-0">
                      <p className="font-bold text-sm text-gray-900 truncate">{item.name}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        Qty: {item.quantity} | LKR {item.discountPrice ? item.discountPrice.toLocaleString() : item.price.toLocaleString()}
                        {item.discountPrice && (
                          <span className="line-through ml-2 text-gray-300">LKR {item.price.toLocaleString()}</span>
                        )}
                      </p>
                      {item.description && (
                        <p className="text-[10px] bg-pink-50 text-pink-700 p-2 rounded-xl mt-2 whitespace-pre-line leading-relaxed">{item.description}</p>
                      )}
                    </div>
                    <span className="font-extrabold text-sm text-gray-900 flex-shrink-0">LKR {((item.discountPrice || item.price) * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right side: Status Updater & Pricing Summary */}
          <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-6 h-fit">
            
            {notice && (
              <div className="bg-black text-white text-xs font-bold p-3 rounded-xl">
                {notice}
              </div>
            )}

            {/* Status changer */}
            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Order & Payment Status</h2>
              <div className="bg-gray-50 p-4 rounded-xl border space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Order Status</label>
                  <select
                    value={status}
                    disabled={updating}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full p-2 border rounded-lg bg-white font-semibold focus:ring-2 focus:ring-black outline-none text-xs"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    disabled={updating}
                    onChange={(e) => handlePaymentStatusChange(e.target.value)}
                    className="w-full p-2 border rounded-lg bg-white font-semibold focus:ring-2 focus:ring-black outline-none text-xs"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Completed">Completed</option>
                    <option value="RefundPending">Refund Pending</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Cancellation Management */}
            <div className="space-y-3 border-t pt-4">
              <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Cancellation Management</h2>
              <div className="bg-gray-50 p-4 rounded-xl border space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-gray-500 uppercase text-[10px]">Cancellation Status</span>
                  <span className="font-black uppercase px-2.5 py-0.5 rounded-full bg-black text-white text-[10px]">
                    {cancellation?.status || "none"}
                  </span>
                </div>
                {cancellation?.reason && (
                  <div>
                    <p className="font-bold text-gray-500 uppercase text-[10px]">Reason</p>
                    <p className="font-semibold text-gray-900 mt-0.5">{cancellation.reason}</p>
                  </div>
                )}
                {cancellation?.comments && (
                  <div>
                    <p className="font-bold text-gray-500 uppercase text-[10px]">Customer Comments</p>
                    <p className="text-gray-700 mt-0.5">{cancellation.comments}</p>
                  </div>
                )}
                <div>
                  <label className="block font-bold text-gray-500 uppercase text-[10px] mb-1">Admin Note</label>
                  <textarea
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    rows={2}
                    placeholder="Internal or refund note..."
                    className="w-full p-2 border rounded-lg bg-white text-xs outline-none"
                  />
                </div>
                {(cancellation?.status === "requested" || cancellation?.status === "whatsapp_request") && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleCancellationAction("approve_cancellation")}
                      className="flex-1 bg-black text-white py-2 rounded-lg font-bold text-[11px] hover:bg-gray-800 transition"
                    >
                      Approve & Restore Stock
                    </button>
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleCancellationAction("reject_cancellation")}
                      className="flex-1 border border-gray-300 bg-white text-gray-800 py-2 rounded-lg font-bold text-[11px] hover:border-black transition"
                    >
                      Reject
                    </button>
                  </div>
                )}
                {paymentStatus === "RefundPending" && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleCancellationAction("mark_refunded")}
                    className="w-full bg-green-700 text-white py-2 rounded-lg font-bold text-[11px] hover:bg-green-800 transition"
                  >
                    Confirm Manual Refund Completed ✓
                  </button>
                )}
              </div>
            </div>

            {/* Bank Slip if BankTransfer */}
            {order.paymentMethod === "BankTransfer" && order.bankSlip && (
              <div className="space-y-2 border-t pt-4">
                <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Bank Slip</h2>
                <a href={order.bankSlip} target="_blank" rel="noreferrer" className="block border rounded-2xl overflow-hidden hover:opacity-90 transition">
                  <div className="relative w-full h-32">
                    <Image src={order.bankSlip} alt="Bank Slip" fill className="object-cover" />
                  </div>
                  <p className="text-center text-[10px] bg-gray-50 py-1.5 font-bold text-gray-600">Click to view full image</p>
                </a>
              </div>
            )}

            {/* Bill Summary */}
            <div className="space-y-3 border-t pt-4">
              <h2 className="text-sm font-black uppercase text-gray-400 border-b pb-2">Pricing Summary</h2>
              <div className="space-y-2 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>LKR {subtotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-red-600 font-semibold">
                    <span>Discount ({order.couponCode})</span>
                    <span>- LKR {discountAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Cost</span>
                  <span>{shippingFee === 0 ? "FREE" : `LKR ${shippingFee.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}</span>
                </div>
                <div className="flex justify-between items-center text-base font-extrabold text-gray-900 border-t pt-3">
                  <span>Total Paid</span>
                  <span className="text-pink-600">LKR {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* ⚡ 100% PRINT-FRIENDLY A4 DISPATCH INVOICE (only appears when printing) ⚡ */}
      <div className="hidden print:block print-container bg-white text-black p-10 space-y-8 text-sm font-sans w-[210mm] h-[297mm]">
        {/* Header Row */}
        <div className="flex justify-between items-start border-b-2 border-black pb-5">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-wider">{settings?.storeName || "THE STORE"}</h1>
            <p className="text-xs text-gray-500 mt-1 uppercase">Luxury Perfumes & Cosmetics</p>
            <p className="text-xs text-gray-500">{settings?.contactAddress}</p>
            <p className="text-xs text-gray-500">📞 {settings?.contactPhone} | ✉ {settings?.contactEmail}</p>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold uppercase">INVOICE / DISPATCH SLIP</h2>
            <p className="text-xs text-gray-400 mt-1">Order ID: <span className="font-mono">{order._id}</span></p>
            <p className="text-xs text-gray-400">Date: {new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        {/* Customer & Shipping Summary */}
        <div className="grid grid-cols-2 gap-8 bg-gray-50 p-5 rounded-xl border">
          <div>
            <h3 className="font-bold uppercase text-xs text-gray-400 mb-2">Ship To:</h3>
            <p className="font-bold text-gray-900">{order.customer.name}</p>
            <p className="text-gray-600 leading-relaxed mt-1">{order.customer.address}</p>
          </div>
          <div>
            <h3 className="font-bold uppercase text-xs text-gray-400 mb-2">Payment Details:</h3>
            <p>• Method: <strong>{order.paymentMethod === "COD" ? "Cash on Delivery (COD)" : "Bank Transfer"}</strong></p>
            <p>• Contact Phone: {order.customer.phone || "N/A"}</p>
          </div>
        </div>

        {/* Items Table */}
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b-2 border-black bg-gray-100 font-bold uppercase">
              <th className="p-3">Item Description</th>
              <th className="p-3 text-center">Qty</th>
              <th className="p-3 text-right">Unit Price</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item._id} className="border-b">
                <td className="p-3">
                  <p className="font-bold text-gray-900">{item.name}</p>
                  {item.description && <p className="text-[10px] text-gray-400 whitespace-pre-line mt-1">{item.description}</p>}
                </td>
                <td className="p-3 text-center font-bold">{item.quantity}</td>
                <td className="p-3 text-right">
                  {item.discountPrice ? (
                    <>
                      <div>LKR {item.discountPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                      <div className="text-[10px] text-gray-500 line-through mt-0.5">LKR {item.price.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                    </>
                  ) : (
                    <div>LKR {item.price.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                  )}
                </td>
                <td className="p-3 text-right font-bold">
                  <div>LKR {((item.discountPrice || item.price) * item.quantity).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Billing Breakdown */}
        <div className="flex justify-end pt-4">
          <div className="w-1/3 text-xs space-y-1.5 text-gray-600 text-right">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>LKR {subtotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-red-600 font-semibold">
                <span>Discount ({order.couponCode}):</span>
                <span>- LKR {discountAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping:</span>
              <span>{shippingFee === 0 ? "FREE" : `LKR ${shippingFee.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-gray-900 border-t pt-2">
              <span>Grand Total:</span>
              <span>LKR {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* ✂️ COURIER PACKAGE LABEL (Live label that can be cut and pasted on the parcel) ✂️ */}
        <div className="border-t-2 border-dashed border-gray-400 pt-10 mt-10">
          <p className="text-[10px] text-gray-400 font-semibold text-center mb-4 uppercase tracking-widest">✂️ Cut along this line and attach to the parcel package ✂️</p>
          
          <div className="border-2 border-black rounded-2xl p-6 bg-white space-y-4 max-w-xl mx-auto">
            <div className="flex justify-between items-center border-b pb-2">
              <span className="text-sm font-black uppercase tracking-wider">{settings?.storeName || "THE STORE"}</span>
              <span className="text-xs font-bold bg-black text-white px-3 py-1 rounded-full uppercase">
                {order.paymentMethod === "COD" ? "💵 COD - Collect Cash" : "🏦 Bank Paid"}
              </span>
            </div>
            
            <div className="space-y-2">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Deliver To:</span>
              <p className="text-lg font-black text-gray-900">{order.customer.name}</p>
              <p className="text-sm font-bold text-gray-800 leading-relaxed">{order.customer.address}</p>
              <p className="text-base font-black text-black pt-2">📞 Phone Number: {order.customer.phone}</p>
            </div>

            {order.paymentMethod === "COD" && (
              <div className="border-t pt-3 flex justify-between items-center">
                <span className="text-xs font-bold uppercase text-red-600">Amount to Collect:</span>
                <span className="text-lg font-black text-red-600">LKR {totalAmount.toLocaleString()}</span>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}