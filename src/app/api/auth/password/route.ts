// src/app/api/auth/password/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { getCustomerSession } from "@/lib/customerSession";

export async function PUT(req: Request) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword) {
      return NextResponse.json({ error: "Current password is required." }, { status: 400 });
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(session.id);

    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    if (!user.password) {
      return NextResponse.json(
        {
          error:
            "This account signs in with Google and does not have a password. Password updates are not available.",
        },
        { status: 400 }
      );
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    // Sessions/tokens issued before this change are rejected by
    // `getCustomerSession`. The tab that performed the change receives a fresh
    // token so it stays signed in.
    user.passwordChangedAt = new Date();
    await user.save();

    const refreshedToken = jwt.sign(
      { id: user._id, email: user.email, role: user.role || "customer" },
      process.env.JWT_SECRET!,
      { expiresIn: "30d" }
    );
    const cookieStore = await cookies();
    cookieStore.set("customer_token", refreshedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return NextResponse.json({
      message: "Password updated successfully.",
      token: refreshedToken,
    }, { status: 200 });
  } catch (error) {
    console.error("Password Update Error:", error);
    return NextResponse.json({ error: "Failed to update password." }, { status: 500 });
  }
}
