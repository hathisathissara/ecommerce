// src/app/api/user/wishlist/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Wishlist from "@/models/Wishlist";
import Product from "@/models/Product";
import Category from "@/models/Category";
import Brand from "@/models/Brand";

void Product;
void Category;
void Brand;

async function resolveUserId(): Promise<string | null> {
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
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string };
    return decoded.id;
  } catch {
    return null;
  }
}

async function getPopulatedWishlist(userId: string) {
  const doc = await Wishlist.findOne({ user: userId }).populate({
    path: "products",
    populate: [
      { path: "category", select: "name" },
      { path: "brand", select: "name" },
    ],
  });
  return (doc?.products || []).filter(Boolean);
}

export async function GET() {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const wishlist = await getPopulatedWishlist(userId);
    return NextResponse.json({ wishlist }, { status: 200 });
  } catch (error) {
    console.error("Wishlist GET Error:", error);
    return NextResponse.json({ error: "Failed to load wishlist" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { productId } = body as { productId?: string };

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return NextResponse.json({ error: "Valid productId is required" }, { status: 400 });
    }

    await connectDB();
    let doc = await Wishlist.findOne({ user: userId });

    if (!doc) {
      doc = await Wishlist.create({
        user: userId,
        products: [new mongoose.Types.ObjectId(productId)],
      });
    } else {
      const idx = doc.products.findIndex(
        (id: mongoose.Types.ObjectId) => id.toString() === productId
      );
      if (idx >= 0) {
        doc.products.splice(idx, 1);
      } else {
        doc.products.unshift(new mongoose.Types.ObjectId(productId));
      }
      await doc.save();
    }

    const wishlist = await getPopulatedWishlist(userId);
    return NextResponse.json({ wishlist }, { status: 200 });
  } catch (error) {
    console.error("Wishlist POST Error:", error);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
