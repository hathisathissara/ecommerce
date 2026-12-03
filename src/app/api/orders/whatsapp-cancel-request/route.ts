// src/app/api/orders/whatsapp-cancel-request/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Order from "@/models/Order";
import User from "@/models/User";
import Setting from "@/models/Setting";
import { checkVerificationRateLimit, phonesMatch } from "@/lib/orderCancellation";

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
    const rawOrderId = String(body.orderId || "").trim().replace(/^#/, "");
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const reason = String(body.reason || "").trim();
    const message = String(body.message || "").trim();

    if (!rawOrderId) {
      return NextResponse.json(
        { error: "Order Number is required" },
        { status: 400 }
      );
    }

    if (!reason) {
      return NextResponse.json(
        { error: "Cancellation reason is required" },
        { status: 400 }
      );
    }

    const authUser = await resolveOptionalUser();

    if (!authUser) {
      const rate = checkVerificationRateLimit(`wa:${ip}`);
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
          { error: "Checkout phone number is required for guest verification" },
          { status: 400 }
        );
      }
    }

    await connectDB();

    let order = null;
    if (mongoose.Types.ObjectId.isValid(rawOrderId)) {
      order = await Order.findById(rawOrderId);
    } else if (phone && /^[0-9a-fA-F]{6,12}$/.test(rawOrderId)) {
      const candidates = await Order.find().sort({ createdAt: -1 }).limit(200);
      order =
        candidates.find(
          (o) =>
            o._id.toString().toLowerCase().endsWith(rawOrderId.toLowerCase()) &&
            phonesMatch(o.customer?.phone || "", phone)
        ) || null;
    }

    if (!order) {
      return NextResponse.json(
        { error: "No matching order found. Please check your Order Number and Phone Number." },
        { status: 404 }
      );
    }

    // Verify ownership
    let authorized = false;
    if (authUser) {
      const dbUser = await User.findById(authUser.id).select("email");
      const userEmail = (dbUser?.email || authUser.email || "").toLowerCase().trim();
      authorized =
        order.user?.toString() === authUser.id ||
        (userEmail.length > 0 && order.customer?.email?.toLowerCase().trim() === userEmail);
    }
    if (!authorized && phone) {
      authorized = phonesMatch(order.customer?.phone || "", phone);
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "No matching order found. Please check your Order Number and Phone Number." },
        { status: 404 }
      );
    }

    // Retrieve seller WhatsApp number from database Settings
    const settings = await Setting.findOne();
    const rawSellerWa = (settings?.whatsappNumber || "").toString();
    const cleanSellerWa = rawSellerWa.replace(/[^\d]/g, "");

    if (!cleanSellerWa || cleanSellerWa.length < 8) {
      return NextResponse.json(
        { error: "Seller WhatsApp number is not configured. Please contact support by email." },
        { status: 400 }
      );
    }

    // Record whatsapp_request WITHOUT cancelling the order, restoring stock, or changing paymentStatus
    if (!order.cancellation || order.cancellation.status === "none" || order.cancellation.status === "rejected") {
      await Order.findByIdAndUpdate(order._id, {
        $set: {
          "cancellation.status": "whatsapp_request",
          "cancellation.reason": reason,
          "cancellation.comments": message,
          "cancellation.requestedAt": new Date(),
        },
      });
    }

    const orderNum = `#${order._id.toString().slice(-8).toUpperCase()}`;
    const customerName = order.customer?.name || "Customer";
    const customerPhone = order.customer?.phone || phone;

    const lines = [
      "Hello, I would like to request cancellation of my order.",
      "",
      `Order Number: ${orderNum} (${order._id.toString()})`,
      `Customer Name: ${customerName}`,
      `Customer Phone: ${customerPhone}`,
      `Cancellation Reason: ${reason}`,
    ];
    if (message) {
      lines.push(`Additional Message: ${message}`);
    }
    lines.push(
      "",
      "Please review my cancellation request and let me know the status.",
      "",
      "Thank you."
    );

    const formattedMessage = lines.join("\n");
    const whatsappUrl = `https://wa.me/${cleanSellerWa}?text=${encodeURIComponent(
      formattedMessage
    )}`;

    return NextResponse.json(
      {
        whatsappUrl,
        sellerNumber: cleanSellerWa,
        message: formattedMessage,
        order: {
          _id: order._id,
          status: order.status,
          paymentStatus: order.paymentStatus,
          customer: order.customer,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("WhatsApp Cancel Request Error:", error);
    return NextResponse.json(
      { error: "Failed to prepare WhatsApp cancellation request" },
      { status: 500 }
    );
  }
}
