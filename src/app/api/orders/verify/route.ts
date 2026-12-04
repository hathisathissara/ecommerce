// src/app/api/orders/verify/route.ts
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import connectDB from "@/lib/db";
import { getCustomerSession } from "@/lib/customerSession";
import { checkVerificationRateLimit } from "@/lib/orderCancellation";
import {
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
    const rawOrderNumber = body.orderNumber ?? body.orderId ?? "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";

    // The authenticated session is the only trusted source of customer identity.
    const session = await getCustomerSession();

    if (!session) {
      const rate = checkVerificationRateLimit(`verify:${ip}`);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error: `Too many verification attempts. Please try again in ${rate.retryAfterSec}s.`,
          },
          { status: 429 }
        );
      }
    }

    await connectDB();

    const result = await resolveOrderForCustomer(rawOrderNumber, session, phone);

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        verified: true,
        isGuest: !session,
        order: serializeVerifiedOrder(result.order),
        eligibility: getCancellationEligibility(result.order),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify Order API Error:", error);
    return NextResponse.json(
      { error: "Failed to verify order. Please try again." },
      { status: 500 }
    );
  }
}
