// src/app/api/auth/reset-password/route.ts
import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import connectDB from "@/lib/db";
import User from "@/models/User";
import PasswordReset from "@/models/PasswordReset";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  getClientIp,
  hashResetToken,
  isValidEmail,
  normalizeEmail,
  validateNewPassword,
} from "@/lib/passwordReset";

const INVALID_TOKEN_MESSAGE =
  "This password reset link is invalid or has expired. Please start again.";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`reset-password:ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many attempts. Please wait before trying again.",
          retryAfterSeconds: ipLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail((body as { email?: unknown }).email);
    const resetToken = typeof (body as { resetToken?: unknown }).resetToken === "string"
      ? (body as { resetToken: string }).resetToken.trim()
      : "";
    const password = typeof (body as { password?: unknown }).password === "string"
      ? (body as { password: string }).password
      : "";

    if (!isValidEmail(email) || resetToken.length < 20 || resetToken.length > 200) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    const passwordError = validateNewPassword(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    await connectDB();
    const tokenHash = hashResetToken(resetToken);
    const record = await PasswordReset.findOne({ email, resetTokenHash: tokenHash });

    if (
      !record ||
      !record.resetTokenHash ||
      !record.resetTokenExpiresAt ||
      record.resetTokenExpiresAt.getTime() < Date.now() ||
      record.usedAt
    ) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    const user = await User.findById(record.user);
    if (!user) {
      await PasswordReset.deleteMany({ email });
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    // Safety: never add password authentication to a Google-only account via
    // the reset flow. Such accounts are handled by the informational email.
    if (!user.password) {
      await PasswordReset.deleteMany({ email });
      return NextResponse.json(
        {
          error:
            "This account uses Google Sign-In and does not have a password to reset. Please continue with Google.",
        },
        { status: 400 }
      );
    }

    if (await bcrypt.compare(password, user.password)) {
      return NextResponse.json(
        { error: "Choose a new password that is different from your current password." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const now = new Date();

    // Atomically consume the reset token before touching the user document.
    // Only one concurrent request can claim it.
    const claimed = await PasswordReset.findOneAndUpdate(
      {
        _id: record._id,
        resetTokenHash: tokenHash,
        usedAt: null,
        resetTokenExpiresAt: { $gt: now },
      },
      { $set: { usedAt: now, resetTokenHash: "" } },
      { new: true }
    );

    if (!claimed) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    // Update only the credentials. Name, email, provider, orders, wishlist and
    // profile data remain untouched.
    user.password = hashedPassword;
    user.passwordChangedAt = now;
    await user.save();

    // Single-use: remove every outstanding challenge for this email.
    await PasswordReset.deleteMany({ email });

    // Invalidate the current browser session (JWT tokens issued earlier are
    // also rejected because their `iat` predates `passwordChangedAt`).
    const cookieStore = await cookies();
    cookieStore.delete("customer_token");

    return NextResponse.json(
      {
        message:
          "Password reset successfully. Sign in with your new password.",
      },
      { status: 200 }
    );
  } catch {
    console.error("Password reset failed.");
    return NextResponse.json(
      { error: "Unable to reset your password. Please try again." },
      { status: 500 }
    );
  }
}
