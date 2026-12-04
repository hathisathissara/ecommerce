import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function hasValidAdminToken(token: string | undefined, secret: string | undefined) {
  if (!token || !secret) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    if (
      header.alg !== "HS256" ||
      typeof payload.id !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return false;
    }

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    return crypto.subtle.verify(
      "HMAC",
      key,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const adminSecret = process.env.ADMIN_SECRET_KEY;

  if (pathname.startsWith("/api/admin")) {
    if (
      pathname === "/api/admin/login" ||
      pathname === "/api/admin/logout" ||
      pathname === "/api/admin/coupons/validate"
    ) {
      return NextResponse.next();
    }

    if (pathname === "/api/admin/setup") {
      const accessPass = request.cookies.get("admin_access_pass")?.value;
      if (!adminSecret || accessPass !== adminSecret) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.next();
    }

    const isAuthenticatedAdmin = await hasValidAdminToken(
      request.cookies.get("admin_token")?.value,
      process.env.JWT_SECRET
    );
    if (!isAuthenticatedAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    const isAuthenticatedAdmin = await hasValidAdminToken(
      request.cookies.get("admin_token")?.value,
      process.env.JWT_SECRET
    );
    const accessPass = request.cookies.get("admin_access_pass")?.value;
    const secretKeyParam = searchParams.get("key");

    // Case 1: Attempting to access login with secret key query param (?key=...)
    if (pathname === "/admin/login" && secretKeyParam) {
      if (adminSecret && secretKeyParam === adminSecret) {
        // Correct secret key: Set access pass cookie and redirect to clean /admin/login
        const cleanUrl = new URL("/admin/login", request.url);
        const response = NextResponse.redirect(cleanUrl);
        response.cookies.set("admin_access_pass", adminSecret, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 60 * 60 * 4, // 4 hours
          path: "/",
        });
        return response;
      }

      // Invalid secret key -> return 404 (Not Found)
      return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
    }

    // Case 2: On /admin/login
    if (pathname === "/admin/login") {
      // If already logged in, go straight to Admin Dashboard
      if (isAuthenticatedAdmin) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }

      // If secret key is enabled and client does NOT have valid access pass -> 404
      if (adminSecret && accessPass !== adminSecret) {
        return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
      }

      return NextResponse.next();
    }

    // Case 3: Other Admin Routes (/admin, /admin/products, /admin/orders, etc.)
    if (!isAuthenticatedAdmin) {
      // If they unlocked login previously, send them to login
      if (adminSecret && accessPass === adminSecret) {
        return NextResponse.redirect(new URL("/admin/login", request.url));
      }

      // If unauthorized with no secret pass, disguise as 404
      return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
    }
  }

  if (pathname.startsWith("/account")) {
    const customerToken = request.cookies.get("customer_token")?.value;
    if (!customerToken) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/account/:path*"],
};