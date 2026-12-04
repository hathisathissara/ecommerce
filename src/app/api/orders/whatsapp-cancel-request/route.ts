// src/app/api/orders/whatsapp-cancel-request/route.ts
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import connectDB from "@/lib/db";
import Setting from "@/models/Setting";
import { getCustomerSession } from "@/lib/customerSession";
import {
  CANCELLATION_REASONS,
  checkVerificationRateLimit,
} from "@/lib/orderCancellation";
import {
  formatOrderNumber,
  getCancellationEligibility,
  resolveOrderForCustomer,
  serializeVerifiedOrder,
} from "@/lib/orderLookup";

export async function POST(req: Request) {
  try {
    const headerStore = await headers();
    const ip =
      headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headerStore.get("x-real-ip") ||
      "unknown";

    const body = await req.json().catch(() => ({}));
    const rawOrderNumber = body.orderId ?? body.orderNumber ?? "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const reason = String(body.reason || "").trim();
    const message = String(body.message || "").trim();

    if (!String(rawOrderNumber).trim()) {
      return NextResponse.json(
        { error: "Order Number is required" },
        { status: 400 }
      );
    }

    if (!reason || !(CANCELLATION_REASONS as readonly string[]).includes(reason)) {
      return NextResponse.json(
        { error: "Please select a valid cancellation reason" },
        { status: 400 }
      );
    }

    if (reason === "Other" && !message) {
      return NextResponse.json(
        { error: "Please provide an explanation when selecting Other" },
        { status: 400 }
      );
    }

    // The authenticated session is the only trusted source of customer identity.
    const session = await getCustomerSession();

    if (!session) {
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

    const result = await resolveOrderForCustomer(rawOrderNumber, session, phone);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const order = result.order;
    const eligibility = getCancellationEligibility(order);

    // Retrieve seller WhatsApp number from the existing Settings database field.
    const settings = await Setting.findOne();
    const rawSellerWa = (settings?.whatsappNumber || "").toString();
    const cleanSellerWa = rawSellerWa.replace(/[^\d]/g, "");

    if (!cleanSellerWa || cleanSellerWa.length < 8) {
      return NextResponse.json(
        { error: "Seller WhatsApp number is not configured. Please contact support by email." },
        { status: 400 }
      );
    }

    const orderNumber = formatOrderNumber(String(order._id));
    const customerName = order.customer?.name || "Customer";
    const customerPhone = order.customer?.phone || phone;

    const lines = [
      "Hello, I would like to request cancellation of my order.",
      "",
      `Order Number: ${orderNumber}`,
      `Customer Name: ${customerName}`,
      `Customer Phone: ${customerPhone}`,
      `Cancellation Reason: ${reason}`,
      `Order Status: ${order.status || "Pending"}`,
      `Payment: ${order.paymentMethod === "BankTransfer" ? "Bank Transfer" : "COD"} (${order.paymentStatus || "Pending"})`,
      `Order Total: LKR ${Number(order.totalAmount || 0).toLocaleString("en-LK")}`,
    ];
    if (message) {
      lines.push("", "Additional Message:", message);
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

    // IMPORTANT: Generating this message never cancels the order, restores
    // stock, changes payment status or triggers a refund. The customer still
    // has to send the WhatsApp message and the seller must process the
    // cancellation from the Admin Dashboard.
    return NextResponse.json(
      {
        whatsappUrl,
        sellerNumber: cleanSellerWa,
        message: formattedMessage,
        order: serializeVerifiedOrder(order),
        eligibility,
        notice:
          "Opening WhatsApp does not cancel the order. Please send the message and wait for the seller to review it.",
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
