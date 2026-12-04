// src/app/api/orders/cancel/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Order from "@/models/Order";
import User from "@/models/User";
import {
  CANCELLATION_REASONS,
  checkVerificationRateLimit,
  isOrderEligibleForCancellation,
  phonesMatch,
  restoreOrderStockOnce,
} from "@/lib/orderCancellation";

async function resolveOptionalUser(): Promise<{ id: string; email: string } | null> {
  const cookieStore = await cookies();
  let token = cookieStore.get("customer_token")?.value;

  if (!token) {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  if (!token) return null;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      id: string;
      email?: string;
    };
    return { id: decoded.id, email: decoded.email || "" };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const headerStore = await headers();
    const ip =
      headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headerStore.get("x-real-ip") ||
      "unknown";

    const body = await req.json();
    const orderId = String(body.orderId || "").trim();
    const reason = String(body.reason || "").trim();
    const comments = String(body.comments || "").trim();
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ error: "Valid Order ID is required" }, { status: 400 });
    }

    if (!reason || !(CANCELLATION_REASONS as readonly string[]).includes(reason)) {
      return NextResponse.json(
        { error: "Please select a valid cancellation reason" },
        { status: 400 }
      );
    }

    if (reason === "Other" && !comments) {
      return NextResponse.json(
        { error: "Please provide an explanation when selecting Other" },
        { status: 400 }
      );
    }

    const authUser = await resolveOptionalUser();

    if (!authUser) {
      const rate = checkVerificationRateLimit(`cancel:${ip}`);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error: `Too many attempts. Please try again in ${rate.retryAfterSec}s.`,
          },
          { status: 429 }
        );
      }

      if (!phone) {
        return NextResponse.json(
          { error: "Phone number used during checkout is required for verification" },
          { status: 401 }
        );
      }
    }

    await connectDB();
    const order = await Order.findById(orderId);

    if (!order) {
      return NextResponse.json(
        { error: "No matching order found" },
        { status: 404 }
      );
    }

    // Verify Ownership (Authenticated User OR Guest Phone Match)
    let authorized = false;
    if (authUser) {
      const dbUser = await User.findById(authUser.id).select("email");
      const userEmail = (dbUser?.email || authUser.email || "").toLowerCase().trim();
      authorized =
        order.user?.toString() === authUser.id ||
        (userEmail.length > 0 && order.customer?.email?.toLowerCase().trim() === userEmail);
    }

    if (!authUser && !authorized && phone) {
      authorized = phonesMatch(order.customer?.phone || "", phone);
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "Order verification failed. Phone number does not match." },
        { status: 403 }
      );
    }

    if (!isOrderEligibleForCancellation(order)) {
      const cancelState = order.cancellation?.status;
      if (cancelState === "requested") {
        return NextResponse.json(
          { error: "A cancellation request is already pending admin review." },
          { status: 400 }
        );
      }
      if (order.status === "Cancelled" || cancelState === "cancelled" || cancelState === "approved") {
        return NextResponse.json(
          { error: "This order has already been cancelled." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        {
          error: `Orders with status "${order.status}" cannot be cancelled online. Please contact Support.`,
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const isPaidBankTransfer =
      order.paymentMethod === "BankTransfer" && order.paymentStatus === "Completed";

    if (isPaidBankTransfer) {
      // Paid Bank Transfer: submit cancellation request for admin approval (do NOT cancel or restore stock yet)
      const updated = await Order.findOneAndUpdate(
        {
          _id: order._id,
          status: { $in: ["Pending", "Confirmed", "Processing"] },
          "cancellation.status": { $nin: ["requested", "approved", "cancelled"] },
        },
        {
          $set: {
            "cancellation.status": "requested",
            "cancellation.reason": reason,
            "cancellation.comments": comments,
            "cancellation.requestedAt": now,
          },
        },
        { new: true }
      );

      if (!updated) {
        return NextResponse.json(
          { error: "Unable to submit cancellation request. Order may have already changed." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          message: "Cancellation request submitted for admin approval.",
          mode: "requested",
          order: updated,
        },
        { status: 200 }
      );
    }

    // COD or Unpaid Bank Transfer: direct cancellation + atomic single stock restoration
    const updated = await Order.findOneAndUpdate(
      {
        _id: order._id,
        status: { $in: ["Pending", "Confirmed", "Processing"] },
        "cancellation.status": { $nin: ["requested", "approved", "cancelled"] },
      },
      {
        $set: {
          status: "Cancelled",
          "cancellation.status": "cancelled",
          "cancellation.reason": reason,
          "cancellation.comments": comments,
          "cancellation.requestedAt": now,
          "cancellation.approvedAt": now,
        },
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Order could not be cancelled because its status changed." },
        { status: 409 }
      );
    }

    await restoreOrderStockOnce(updated._id.toString());

    return NextResponse.json(
      {
        message: "Order cancelled successfully.",
        mode: "cancelled",
        order: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Cancel Order API Error:", error);
    return NextResponse.json(
      { error: "Failed to process cancellation" },
      { status: 500 }
    );
  }
}
