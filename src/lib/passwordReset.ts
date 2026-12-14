// src/lib/passwordReset.ts
// Shared helpers for the customer password recovery flow (web + mobile).
import crypto from "node:crypto";
import bcrypt from "bcrypt";

export { RESET_PASSWORD_MIN_LENGTH, validateNewPassword } from "@/lib/password";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const RESET_REQUEST_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const RESET_REQUEST_MAX_PER_WINDOW = 5;
export const RESET_RECORD_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.toLowerCase().trim() : "";
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

/** Cryptographically secure 6-digit OTP, zero-padded. */
export function generateOtp(): string {
  return crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

export async function hashOtp(otp: string): Promise<string> {
  return bcrypt.hash(otp, 10);
}

export async function verifyOtpHash(otp: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(otp, hash);
}

/**
 * High-entropy reset token. Only the SHA-256 digest is persisted, so a
 * database leak cannot be replayed against the reset endpoint.
 */
export function generateResetToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function isValidOtpFormat(otp: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp);
}

/** Best-effort client IP for rate limiting behind Vercel/proxies. */
export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}
