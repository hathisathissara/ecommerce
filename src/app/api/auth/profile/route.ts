// src/app/api/auth/profile/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import connectDB from "@/lib/db";
import { verifyCustomerToken } from "@/lib/customerSession";
import User from "@/models/User";

export async function PUT(req: Request) {
  try {
    // 1. Resolve JWT Token from HTTP cookie (Web) or Authorization header (Mobile)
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
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const session = await verifyCustomerToken(token);
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { name, phone, address, city, postalCode } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    await connectDB();
    const updatedUser = await User.findByIdAndUpdate(
      session.id,
      {
        $set: {
          name: name.trim(),
          phone: typeof phone === "string" ? phone.trim() : "",
          address: typeof address === "string" ? address.trim() : "",
          city: typeof city === "string" ? city.trim() : "",
          postalCode: typeof postalCode === "string" ? postalCode.trim() : "",
        },
      },
      { new: true }
    ).select("-password");

    return NextResponse.json({
      message: "Profile updated successfully",
      user: updatedUser,
    }, { status: 200 });

  } catch (error) {
    console.error("Profile Update Error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}