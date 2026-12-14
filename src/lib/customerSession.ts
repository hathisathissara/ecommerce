// src/lib/customerSession.ts
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/db";
import User from "@/models/User";

export interface CustomerSession {
  id: string;
  email?: string;
}

/**
 * Returns false when a stateless JWT was issued before the account's last
 * password change. Existing accounts without `passwordChangedAt` keep working.
 */
export function isTokenIssuedAfterPasswordChange(
  issuedAt: number | undefined,
  passwordChangedAt: Date | null | undefined
): boolean {
  if (!passwordChangedAt) return true;
  const changedAtSeconds = Math.floor(new Date(passwordChangedAt).getTime() / 1000);
  if (!Number.isFinite(changedAtSeconds)) return true;
  return typeof issuedAt === "number" && issuedAt >= changedAtSeconds;
}

/**
 * Verify a customer JWT and reject tokens issued before the account's last
 * password change. Returns null for invalid, unknown or stale tokens.
 */
export async function verifyCustomerToken(
  token: string
): Promise<CustomerSession | null> {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      id?: string;
      email?: string;
      iat?: number;
    };
    if (!decoded?.id) return null;

    await connectDB();
    const user = await User.findById(decoded.id).select("passwordChangedAt");
    if (!user) return null;
    if (!isTokenIssuedAfterPasswordChange(decoded.iat, user.passwordChangedAt)) {
      return null;
    }

    return { id: decoded.id, email: decoded.email || "" };
  } catch {
    return null;
  }
}

/**
 * Resolve the authenticated customer from the web cookie or mobile bearer token.
 * Returns null for missing/invalid sessions, including tokens issued before the
 * last password reset.
 */
export async function getCustomerSession(): Promise<CustomerSession | null> {
  const cookieStore = await cookies();
  let token = cookieStore.get("customer_token")?.value;

  if (!token) {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  if (!token) return null;

  return verifyCustomerToken(token);
}
