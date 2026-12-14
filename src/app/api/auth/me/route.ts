// src/app/api/auth/me/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { isTokenIssuedAfterPasswordChange } from "@/lib/customerSession";

export async function GET() {
  try {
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
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      id: string;
      iat?: number;
    };
    await connectDB();
    const user = await User.findById(decoded.id).select("-password");

    if (
      !user ||
      !isTokenIssuedAfterPasswordChange(decoded.iat, user.passwordChangedAt)
    ) {
      // The password changed after this token was issued. End the web session.
      cookieStore.delete("customer_token");
      return NextResponse.json({ user: null }, { status: 200 });
    }

    return NextResponse.json({ user }, { status: 200 });
  } catch {
    return NextResponse.json({ user: null }, { status: 200 });
  }
}
