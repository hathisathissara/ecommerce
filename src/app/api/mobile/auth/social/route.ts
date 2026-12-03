// src/app/api/mobile/auth/social/route.ts
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import User from "@/models/User";
import jwt from "jsonwebtoken";

export async function POST(req: Request) {
  try {
    await connectDB();
    const { provider, accessToken, idToken } = await req.json();

    let email = "";
    let name = "";
    let image = "";

    if (provider === "google") {
      if (!idToken) {
        return NextResponse.json({ error: "Google ID token is required" }, { status: 400 });
      }
      const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
      if (!googleRes.ok) {
        return NextResponse.json({ error: "Invalid Google token" }, { status: 401 });
      }
      const googleData = await googleRes.json();
      email = googleData.email;
      name = googleData.name || email.split("@")[0];
      image = googleData.picture || "";
    } else if (provider === "facebook") {
      if (!accessToken) {
        return NextResponse.json({ error: "Facebook access token is required" }, { status: 400 });
      }
      const fbRes = await fetch(
        `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${accessToken}`
      );
      if (!fbRes.ok) {
        return NextResponse.json({ error: "Invalid Facebook token" }, { status: 401 });
      }
      const fbData = await fbRes.json();
      email = fbData.email || `${fbData.id}@facebook.com`;
      name = fbData.name || "Facebook User";
      image = fbData.picture?.data?.url || "";
    } else {
      return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
    }

    if (!email) {
      return NextResponse.json({ error: "Could not retrieve email from provider" }, { status: 400 });
    }

    let user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      user = await User.create({
        name,
        email: email.toLowerCase().trim(),
        image,
        provider,
      });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: "customer" },
      process.env.JWT_SECRET!,
      { expiresIn: "30d" }
    );

    return NextResponse.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        address: user.address || "",
        city: user.city || "",
        postalCode: user.postalCode || "",
        image: user.image || "",
      },
    }, { status: 200 });
  } catch (error) {
    console.error("Social Auth Error:", error);
    return NextResponse.json({ error: "Social authentication failed" }, { status: 500 });
  }
}