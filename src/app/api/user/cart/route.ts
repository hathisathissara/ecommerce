// src/app/api/user/cart/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

interface RawCartItem {
  _id: string;
  name?: string;
  price?: number;
  discountPrice?: number | null;
  image?: string;
  quantity: number;
  description?: string;
}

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

function mergeById(items: RawCartItem[]): RawCartItem[] {
  const map = new Map<string, RawCartItem>();
  for (const raw of items) {
    if (!raw || typeof raw._id !== "string" || !raw._id.trim()) continue;
    const qty = Math.floor(Number(raw.quantity) || 0);
    if (qty <= 0) continue;

    const existing = map.get(raw._id);
    if (existing) {
      existing.quantity += qty;
    } else {
      map.set(raw._id, { ...raw, quantity: qty });
    }
  }
  return Array.from(map.values());
}

async function validateAndNormalizeItems(rawItems: RawCartItem[]) {
  const deduped = mergeById(rawItems);
  const validated: RawCartItem[] = [];

  for (const item of deduped) {
    if (item._id.startsWith("gift-box-") || item._id.startsWith("custom-gift-")) {
      validated.push({
        _id: item._id,
        name: item.name || "Custom Gift Box",
        price: Number(item.price) || 0,
        discountPrice: item.discountPrice ?? undefined,
        image: item.image || "",
        quantity: item.quantity,
        description: item.description,
      });
      continue;
    }

    const parts = item._id.split("-");
    const prodId = parts[0];
    const size = parts.length > 1 && parts[1] ? parts[1] : undefined;
    const color = parts.length > 2 && parts[2] ? parts[2] : undefined;

    if (!mongoose.Types.ObjectId.isValid(prodId)) {
      continue;
    }

    const product = await Product.findById(prodId);
    if (!product) {
      continue;
    }

    let price = product.price;
    let discountPrice =
      product.discountPrice && product.discountPrice > 0
        ? product.discountPrice
        : undefined;
    let availableStock = typeof product.stock === "number" ? product.stock : 0;

    if ((size || color) && Array.isArray(product.variants) && product.variants.length > 0) {
      const variant = product.variants.find(
        (v: { size?: string; color?: string }) =>
          (!size || v.size === size) && (!color || v.color === color)
      );
      if (variant) {
        price = variant.price;
        discountPrice =
          variant.discountPrice && variant.discountPrice > 0
            ? variant.discountPrice
            : undefined;
        availableStock = typeof variant.stock === "number" ? variant.stock : availableStock;
      }
    }

    if (availableStock <= 0) {
      continue;
    }

    const clampedQty = Math.min(item.quantity, availableStock);
    if (clampedQty <= 0) continue;

    const variantParts = [size, color].filter(Boolean);
    const displayName =
      variantParts.length > 0
        ? `${product.name} (${variantParts.join(" / ")})`
        : product.name;

    validated.push({
      _id: item._id,
      name: item.name || displayName,
      price,
      discountPrice,
      image: item.image || (Array.isArray(product.images) ? product.images[0] : "") || "",
      quantity: clampedQty,
      description: item.description,
    });
  }

  return validated;
}

export async function GET() {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const cart = await Cart.findOne({ user: userId });
    const items = cart ? await validateAndNormalizeItems(cart.items || []) : [];

    return NextResponse.json({ items }, { status: 200 });
  } catch (error) {
    console.error("Cart GET Error:", error);
    return NextResponse.json({ error: "Failed to load cart" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    await connectDB();
    const validatedItems = await validateAndNormalizeItems(rawItems);

    const updated = await Cart.findOneAndUpdate(
      { user: userId },
      { $set: { items: validatedItems } },
      { new: true, upsert: true }
    );

    return NextResponse.json({ items: updated.items }, { status: 200 });
  } catch (error) {
    console.error("Cart PUT Error:", error);
    return NextResponse.json({ error: "Failed to save cart" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const incomingItems: RawCartItem[] = Array.isArray(body.items)
      ? body.items
      : body.item
      ? [{ ...body.item, quantity: body.quantity ?? body.item.quantity ?? 1 }]
      : [];

    await connectDB();
    const existingCart = await Cart.findOne({ user: userId });
    const existingItems: RawCartItem[] = existingCart?.items || [];

    // Merge existing backend cart + incoming items, summing quantities without duplicates
    const combined = mergeById([...existingItems, ...incomingItems]);
    const validatedItems = await validateAndNormalizeItems(combined);

    const updated = await Cart.findOneAndUpdate(
      { user: userId },
      { $set: { items: validatedItems } },
      { new: true, upsert: true }
    );

    return NextResponse.json({ items: updated.items }, { status: 200 });
  } catch (error) {
    console.error("Cart POST Error:", error);
    return NextResponse.json({ error: "Failed to merge cart" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    await Cart.findOneAndUpdate(
      { user: userId },
      { $set: { items: [] } },
      { upsert: true }
    );

    return NextResponse.json({ items: [] }, { status: 200 });
  } catch (error) {
    console.error("Cart DELETE Error:", error);
    return NextResponse.json({ error: "Failed to clear cart" }, { status: 500 });
  }
}
