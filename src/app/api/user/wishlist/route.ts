// src/app/api/user/wishlist/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import User from "@/models/User";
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
  const user = await User.findById(userId)
    .select("wishlist")
    .populate({
      path: "wishlist",
      populate: [
        { path: "category", select: "name" },
        { path: "brand", select: "name" },
      ],
    });
  return (user?.wishlist || []).filter(Boolean);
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
    const { productId, productIds } = body as {
      productId?: string;
      productIds?: string[];
    };

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!Array.isArray(user.wishlist)) {
      user.wishlist = [];
    }

    // Merge array of productIds (used when syncing local guest wishlist on login)
    if (Array.isArray(productIds) && productIds.length > 0) {
      const existingIds = new Set(
        user.wishlist.map((id: mongoose.Types.ObjectId) => id.toString())
      );
      for (const id of productIds) {
        if (mongoose.Types.ObjectId.isValid(id) && !existingIds.has(id)) {
          user.wishlist.push(new mongoose.Types.ObjectId(id));
          existingIds.add(id);
        }
      }
      await user.save();
    } else if (productId && mongoose.Types.ObjectId.isValid(productId)) {
      // Toggle single productId
      const idx = user.wishlist.findIndex(
        (id: mongoose.Types.ObjectId) => id.toString() === productId
      );
      if (idx >= 0) {
        user.wishlist.splice(idx, 1);
      } else {
        user.wishlist.unshift(new mongoose.Types.ObjectId(productId));
      }
      await user.save();
    }

    const wishlist = await getPopulatedWishlist(userId);
    return NextResponse.json({ wishlist }, { status: 200 });
  } catch (error) {
    console.error("Wishlist POST Error:", error);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
