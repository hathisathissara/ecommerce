// src/app/api/orders/track/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Order from "@/models/Order";
import User from "@/models/User";
import {
  checkVerificationRateLimit,
  isOrderEligibleForCancellation,
  phonesMatch,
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
    const rawOrderId = String(body.orderId || "").trim().replace(/^#/, "");
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const authUser = await resolveOptionalUser();
    const requirePhoneVerification =
      !authUser && (Boolean(body.requirePhoneVerification) || phone.length > 0);

    if (!rawOrderId) {
      return NextResponse.json(
        { error: "Order Number is required" },
        { status: 400 }
      );
    }

    if (requirePhoneVerification) {
      const rate = checkVerificationRateLimit(`track:${ip}`);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error: `Too many verification attempts. Please try again in ${rate.retryAfterSec}s.`,
          },
          { status: 429 }
        );
      }

      if (!phone) {
        return NextResponse.json(
          { error: "Phone Number used during checkout is required" },
          { status: 400 }
        );
      }
    }

    await connectDB();

    let order = null;
    if (mongoose.Types.ObjectId.isValid(rawOrderId)) {
      order = await Order.findById(rawOrderId);
    } else if (/^[0-9a-fA-F]{6,12}$/.test(rawOrderId)) {
      // Allow short order suffix lookup when verified by authenticated owner or matching guest phone
      const candidates = await Order.find().sort({ createdAt: -1 }).limit(200);
      if (authUser) {
        const dbUser = await User.findById(authUser.id).select("email");
        const email = (dbUser?.email || authUser.email || "").toLowerCase().trim();
        order =
          candidates.find(
            (o) =>
              o._id.toString().toLowerCase().endsWith(rawOrderId.toLowerCase()) &&
              (o.user?.toString() === authUser.id ||
                (email.length > 0 && o.customer?.email?.toLowerCase().trim() === email))
          ) || null;
      } else if (requirePhoneVerification) {
        order =
          candidates.find(
            (o) =>
              o._id.toString().toLowerCase().endsWith(rawOrderId.toLowerCase()) &&
              phonesMatch(o.customer?.phone || "", phone)
          ) || null;
      }
    } else {
      return NextResponse.json(
        {
          error: requirePhoneVerification
            ? "No matching order found. Please verify your Order Number and Phone Number."
            : "Invalid Order ID format",
        },
        { status: 404 }
      );
    }

    if (!order) {
      return NextResponse.json(
        {
          error: requirePhoneVerification
            ? "No matching order found. Please verify your Order Number and Phone Number."
            : "Order not found",
        },
        { status: 404 }
      );
    }

    if (authUser && Boolean(body.requirePhoneVerification)) {
      const dbUser = await User.findById(authUser.id).select("email");
      const email = (dbUser?.email || authUser.email || "").toLowerCase().trim();
      const isOwner =
        order.user?.toString() === authUser.id ||
        (email.length > 0 && order.customer?.email?.toLowerCase().trim() === email);
      if (!isOwner) {
        return NextResponse.json(
          { error: "No matching order found for your account." },
          { status: 404 }
        );
      }
    } else if (requirePhoneVerification) {
      if (!phonesMatch(order.customer?.phone || "", phone)) {
        return NextResponse.json(
          {
            error:
              "No matching order found. Please verify your Order Number and Phone Number.",
          },
          { status: 404 }
        );
      }
    }

    const serialized = JSON.parse(JSON.stringify(order));
    return NextResponse.json(
      {
        ...serialized,
        canCancel: isOrderEligibleForCancellation(order),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Track Order Error:", error);
    return NextResponse.json(
      { error: "Server error tracking order" },
      { status: 500 }
    );
  }
}
