// src/app/api/auth/verify-reset-otp/route.ts
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import PasswordReset from "@/models/PasswordReset";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  generateResetToken,
  getClientIp,
  hashResetToken,
  isValidEmail,
  isValidOtpFormat,
  normalizeEmail,
  OTP_MAX_ATTEMPTS,
  RESET_RECORD_TTL_MS,
  RESET_TOKEN_TTL_MS,
  verifyOtpHash,
} from "@/lib/passwordReset";

const INVALID_CODE_MESSAGE =
  "Invalid or expired verification code. Please request a new code.";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`verify-reset:ip:${ip}`, 30, 15 * 60 * 1000);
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
    const otp = typeof (body as { otp?: unknown }).otp === "string"
      ? (body as { otp: string }).otp.trim()
      : "";

    if (!isValidEmail(email) || !isValidOtpFormat(otp)) {
      return NextResponse.json(
        { error: "Enter the 6-digit code from your email." },
        { status: 400 }
      );
    }

    await connectDB();
    const record = await PasswordReset.findOne({ email });

    if (
      !record ||
      !record.otpHash ||
      !record.otpExpiresAt ||
      record.otpExpiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json({ error: INVALID_CODE_MESSAGE }, { status: 400 });
    }

    if (record.otpAttempts >= OTP_MAX_ATTEMPTS) {
      return NextResponse.json(
        {
          error: "Too many incorrect attempts. Please request a new code.",
          retryAfterSeconds: 60,
        },
        {
          status: 429,
          headers: { "Retry-After": "60" },
        }
      );
    }

    const isMatch = await verifyOtpHash(otp, record.otpHash);

    if (!isMatch) {
      record.otpAttempts = Math.min(record.otpAttempts + 1, OTP_MAX_ATTEMPTS);

      if (record.otpAttempts >= OTP_MAX_ATTEMPTS) {
        // Invalidate the challenge after the final failed attempt.
        record.otpHash = "";
        record.otpExpiresAt = null;
        await record.save();
        return NextResponse.json(
          {
            error: "Too many incorrect attempts. Please request a new code.",
            retryAfterSeconds: 60,
          },
          {
            status: 429,
            headers: { "Retry-After": "60" },
          }
        );
      }

      await record.save();
      return NextResponse.json({ error: INVALID_CODE_MESSAGE }, { status: 400 });
    }

    // Success: consume the OTP immediately and issue a short-lived, single-use
    // reset token. Only its SHA-256 hash is stored.
    const now = Date.now();
    const resetToken = generateResetToken();

    record.otpHash = "";
    record.otpExpiresAt = null;
    record.otpAttempts = 0;
    record.verifiedAt = new Date(now);
    record.resetTokenHash = hashResetToken(resetToken);
    record.resetTokenExpiresAt = new Date(now + RESET_TOKEN_TTL_MS);
    record.usedAt = null;
    record.expiresAt = new Date(now + RESET_RECORD_TTL_MS);
    await record.save();

    return NextResponse.json(
      {
        message: "Verification successful. Create your new password.",
        resetToken,
        expiresInSeconds: Math.round(RESET_TOKEN_TTL_MS / 1000),
      },
      { status: 200 }
    );
  } catch {
    console.error("Reset OTP verification failed.");
    return NextResponse.json(
      { error: "Unable to verify the code. Please try again." },
      { status: 500 }
    );
  }
}
