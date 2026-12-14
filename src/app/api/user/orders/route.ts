// src/app/api/user/orders/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import connectDB from "@/lib/db";
import { verifyCustomerToken } from "@/lib/customerSession";
import Order from "@/models/Order";
import User from "@/models/User";

export async function GET() {
  try {
    // 1. Resolve token from cookie (Web) or header (Mobile)
    const cookieStore = await cookies();
    let token = cookieStore.get("customer_token")?.value;

    if (!token) {
      const headerStore = await headers();
      const authHeader = headerStore.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const session = await verifyCustomerToken(token);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(session.id);
    const userEmail = user?.email || session.email || "";

    // 2. Find all orders belonging to this user or their registered email
    const orders = await Order.find({
      $or: [
        { user: session.id },
        { "customer.email": userEmail.toLowerCase().trim() },
      ],
    }).sort({ createdAt: -1 });

    return NextResponse.json(orders, { status: 200 });
  } catch (error) {
    console.error("User Orders API Error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}