// src/app/api/auth/forgot-password/route.ts
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import User from "@/models/User";
import PasswordReset from "@/models/PasswordReset";
import { sendPasswordResetOtpEmail, sendPasswordResetUnavailableEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  generateOtp,
  getClientIp,
  hashOtp,
  hashResetToken,
  isValidEmail,
  normalizeEmail,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  RESET_RECORD_TTL_MS,
  RESET_REQUEST_MAX_PER_WINDOW,
  RESET_REQUEST_WINDOW_MS,
} from "@/lib/passwordReset";

const GENERIC_MESSAGE =
  "If an account exists for this email, we've sent a verification code.";

function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      error: "Too many requests. Please wait before trying again.",
      retryAfterSeconds,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail((body as { email?: unknown }).email);

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    // IP-level protection for the endpoint as a whole.
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`forgot:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequests(ipLimit.retryAfterSeconds);
    }

    // Email-level limits are applied to every address (registered or not) so
    // responses cannot be used to discover which emails exist.
    const emailKey = hashResetToken(email);
    const hourlyLimit = checkRateLimit(
      `forgot:hour:${emailKey}`,
      RESET_REQUEST_MAX_PER_WINDOW,
      RESET_REQUEST_WINDOW_MS
    );
    if (!hourlyLimit.allowed) {
      return tooManyRequests(hourlyLimit.retryAfterSeconds);
    }

    const cooldownLimit = checkRateLimit(
      `forgot:cooldown:${emailKey}`,
      1,
      OTP_RESEND_COOLDOWN_MS
    );
    if (!cooldownLimit.allowed) {
      return tooManyRequests(cooldownLimit.retryAfterSeconds);
    }

    await connectDB();
    const user = await User.findOne({ email });

    // Unknown email: return the same response as a real account.
    if (!user) {
      return NextResponse.json(
        { message: GENERIC_MESSAGE, resendAfterSeconds: 60 },
        { status: 200 }
      );
    }

    // Google/Facebook-only accounts have no password. Send an informational
    // notice (only the mailbox owner can read it) instead of creating a
    // password through the reset flow.
    if (!user.password) {
      try {
        await sendPasswordResetUnavailableEmail({ to: email, name: user.name });
      } catch {
        // Never surface provider details or the email address.
        console.error("Password reset notice delivery failed.");
      }
      return NextResponse.json(
        { message: GENERIC_MESSAGE, resendAfterSeconds: 60 },
        { status: 200 }
      );
    }

    const now = Date.now();
    const existing = await PasswordReset.findOne({ email });

    // Cross-instance cooldown backstop. Stay silent (200) so a second quick
    // request cannot distinguish registered from unregistered addresses.
    if (
      existing?.lastOtpSentAt &&
      now - new Date(existing.lastOtpSentAt).getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      return NextResponse.json(
        { message: GENERIC_MESSAGE, resendAfterSeconds: 60 },
        { status: 200 }
      );
    }

    let requestCount = 1;
    let requestWindowStartedAt = new Date(now);
    if (
      existing?.requestWindowStartedAt &&
      now - new Date(existing.requestWindowStartedAt).getTime() <
        RESET_REQUEST_WINDOW_MS
    ) {
      if (existing.requestCount >= RESET_REQUEST_MAX_PER_WINDOW) {
        return NextResponse.json(
          { message: GENERIC_MESSAGE, resendAfterSeconds: 60 },
          { status: 200 }
        );
      }
      requestCount = existing.requestCount + 1;
      requestWindowStartedAt = new Date(existing.requestWindowStartedAt);
    }

    // Cryptographically secure OTP. Only the bcrypt hash is persisted; any
    // previous challenge for this email is replaced, so old OTPs stop working.
    const otp = generateOtp();
    const otpHash = await hashOtp(otp);
    // One timestamp is used for both persistence and the email, so the message
    // always states the real expiry of the code it contains.
    const otpExpiresAt = new Date(now + OTP_TTL_MS);

    await PasswordReset.findOneAndUpdate(
      { email },
      {
        $set: {
          user: user._id,
          otpHash,
          otpExpiresAt,
          otpAttempts: 0,
          lastOtpSentAt: new Date(now),
          requestCount,
          requestWindowStartedAt,
          resetTokenHash: "",
          resetTokenExpiresAt: null,
          verifiedAt: null,
          usedAt: null,
          expiresAt: new Date(now + RESET_RECORD_TTL_MS),
        },
      },
      { upsert: true, new: true }
    );

    try {
      await sendPasswordResetOtpEmail({
        to: email,
        name: user.name,
        otp,
        expiresAt: otpExpiresAt,
      });
    } catch {
      // Deliberately do not log provider responses (they may contain PII) or
      // the OTP. The generic response is returned either way.
      console.error("Password reset email delivery failed.");
    }

    return NextResponse.json(
      { message: GENERIC_MESSAGE, resendAfterSeconds: 60 },
      { status: 200 }
    );
  } catch {
    console.error("Forgot password request failed.");
    return NextResponse.json(
      { error: "Unable to process your request. Please try again." },
      { status: 500 }
    );
  }
}
