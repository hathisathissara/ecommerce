// src/lib/customerSession.ts
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";

export interface CustomerSession {
  id: string;
  email?: string;
}

/**
 * Resolve the authenticated customer from the web cookie or mobile bearer token.
 * Returns null for missing/invalid sessions.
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

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      id?: string;
      email?: string;
    };
    if (!decoded?.id) return null;
    return { id: decoded.id, email: decoded.email || "" };
  } catch {
    return null;
  }
}
