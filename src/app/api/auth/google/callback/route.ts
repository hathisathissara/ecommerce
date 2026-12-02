// src/app/api/auth/google/callback/route.ts
import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/db";
import User from "@/models/User";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/login?error=GoogleAuthFailed`);
  }

  try {
    // Exchange authorization code for Google access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(`${baseUrl}/login?error=TokenExchangeFailed`);
    }

    // Fetch user profile from Google
    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const googleUser = await userRes.json();

    if (!googleUser.email) {
      return NextResponse.redirect(`${baseUrl}/login?error=NoEmailFound`);
    }

    // Find or create user in MongoDB
    await connectDB();
    let user = await User.findOne({ email: googleUser.email.toLowerCase().trim() });
    if (!user) {
      user = await User.create({
        name: googleUser.name || googleUser.email.split("@")[0],
        email: googleUser.email.toLowerCase().trim(),
        image: googleUser.picture || "",
        provider: "google",
      });
    }

    // Sign JWT and store HTTP-only cookie
    const token = jwt.sign(
      { id: user._id, email: user.email, role: "customer" },
      process.env.JWT_SECRET!,
      { expiresIn: "30d" }
    );

    const cookieStore = await cookies();
    cookieStore.set("customer_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return NextResponse.redirect(`${baseUrl}/`);
  } catch (error) {
    console.error("Google OAuth Callback Error:", error);
    return NextResponse.redirect(`${baseUrl}/login?error=ServerError`);
  }
}