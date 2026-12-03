// src/app/api/admin/orders/route.ts
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Order from "@/models/Order";
import { restoreOrderStockOnce } from "@/lib/orderCancellation";

// 1. View All Orders (GET)
export async function GET() {
  try {
    await connectDB();
    const orders = await Order.find().sort({ createdAt: -1 });
    return NextResponse.json(orders, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

// 2. Update Order Status, Payment Status, or Cancellation Request (PUT)
export async function PUT(req: Request) {
  try {
    await connectDB();
    const body = await req.json();
    const { orderId, status, action, adminNote, paymentStatus, markRefunded } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }

    const existing = await Order.findById(orderId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const now = new Date();

    // A. Approve Cancellation Request (or WhatsApp request)
    if (action === "approve_cancellation") {
      if (existing.status === "Shipped" || existing.status === "Delivered") {
        return NextResponse.json(
          { error: `Cannot approve cancellation for ${existing.status} order` },
          { status: 400 }
        );
      }

      let nextPaymentStatus = existing.paymentStatus || "Pending";
      if (existing.paymentMethod === "BankTransfer" && existing.paymentStatus === "Completed") {
        nextPaymentStatus = markRefunded ? "Refunded" : "RefundPending";
      }

      const updatedOrder = await Order.findByIdAndUpdate(
        orderId,
        {
          $set: {
            status: "Cancelled",
            paymentStatus: nextPaymentStatus,
            "cancellation.status": "approved",
            "cancellation.approvedAt": now,
            "cancellation.adminNote": typeof adminNote === "string" ? adminNote.trim() : "",
          },
        },
        { new: true }
      );

      await restoreOrderStockOnce(orderId);

      return NextResponse.json(
        {
          message: "Cancellation approved and stock restored.",
          order: updatedOrder,
        },
        { status: 200 }
      );
    }

    // B. Reject Cancellation Request
    if (action === "reject_cancellation") {
      const updatedOrder = await Order.findByIdAndUpdate(
        orderId,
        {
          $set: {
            "cancellation.status": "rejected",
            "cancellation.rejectedAt": now,
            "cancellation.adminNote": typeof adminNote === "string" ? adminNote.trim() : "",
          },
        },
        { new: true }
      );

      return NextResponse.json(
        {
          message: "Cancellation request rejected.",
          order: updatedOrder,
        },
        { status: 200 }
      );
    }

    // C. Confirm Manual Refund Completed
    if (action === "mark_refunded") {
      const updatedOrder = await Order.findByIdAndUpdate(
        orderId,
        { $set: { paymentStatus: "Refunded" } },
        { new: true }
      );
      return NextResponse.json(
        { message: "Order marked as Refunded.", order: updatedOrder },
        { status: 200 }
      );
    }

    // D. Update Payment Status (e.g. BankTransfer Pending -> Completed)
    if (action === "update_payment_status" && paymentStatus) {
      const updatedOrder = await Order.findByIdAndUpdate(
        orderId,
        { $set: { paymentStatus } },
        { new: true }
      );
      return NextResponse.json(
        { message: `Payment status updated to ${paymentStatus}.`, order: updatedOrder },
        { status: 200 }
      );
    }

    // E. Standard Order Status Update
    if (!status) {
      return NextResponse.json({ error: "Order status is required" }, { status: 400 });
    }

    const updateFields: Record<string, unknown> = { status };
    if (status === "Cancelled" && (!existing.cancellation || existing.cancellation.status === "none")) {
      updateFields["cancellation.status"] = "cancelled";
      updateFields["cancellation.approvedAt"] = now;
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      orderId,
      { $set: updateFields },
      { new: true }
    );

    if (status === "Cancelled") {
      await restoreOrderStockOnce(orderId);
    }

    return NextResponse.json(
      { message: "Order status updated successfully", order: updatedOrder },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin Orders PUT Error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
