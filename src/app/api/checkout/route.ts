// src/app/api/checkout/route.ts
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Order from "@/models/Order";
import Cart from "@/models/Cart";
import Product from "@/models/Product";
import Coupon from "@/models/Coupon";
import Setting from "@/models/Setting";
import { sendOrderEmail } from "@/lib/email";

async function resolveOptionalUserId(): Promise<string | null> {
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

export async function POST(req: Request) {
  try {
    await connectDB();
    const body = await req.json();
    const { customer, items, paymentMethod, bankSlip, couponCode } = body;

    if (
      !customer ||
      !customer.name?.trim() ||
      !customer.email?.trim() ||
      !customer.phone?.trim() ||
      !customer.address?.trim() ||
      !Array.isArray(items) ||
      items.length === 0 ||
      !paymentMethod
    ) {
      return NextResponse.json(
        { error: "Required shipping and order fields are missing" },
        { status: 400 }
      );
    }

    if (paymentMethod !== "COD" && paymentMethod !== "BankTransfer") {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    if (paymentMethod === "BankTransfer" && !bankSlip) {
      return NextResponse.json(
        { error: "Bank slip is required for Bank Transfer" },
        { status: 400 }
      );
    }

    const userId = await resolveOptionalUserId();

    // ⚡ Backend Price, Stock & Quantity Verification ⚡
    let calculatedSubtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const qty = Math.floor(Number(item.quantity) || 0);
      if (qty <= 0) {
        return NextResponse.json(
          { error: `Invalid quantity for ${item.name || "product"}` },
          { status: 400 }
        );
      }

      if (
        typeof item._id === "string" &&
        (item._id.startsWith("gift-box-") || item._id.startsWith("custom-gift-"))
      ) {
        const unitPrice = Number(item.discountPrice || item.price) || 0;
        calculatedSubtotal += unitPrice * qty;
        verifiedItems.push({ ...item, quantity: qty });
        continue;
      }

      const parts = typeof item._id === "string" ? item._id.split("-") : [];
      const prodId = parts[0] || "";
      const size = parts.length > 1 && parts[1] ? parts[1] : undefined;
      const color = parts.length > 2 && parts[2] ? parts[2] : undefined;

      if (!mongoose.Types.ObjectId.isValid(prodId)) {
        return NextResponse.json(
          { error: `Invalid product ID: ${item._id}` },
          { status: 400 }
        );
      }

      const product = await Product.findById(prodId);
      if (!product) {
        return NextResponse.json(
          { error: `Product not found: ${item.name}` },
          { status: 400 }
        );
      }

      let originalPrice = product.price;
      let dbDiscountPrice =
        product.discountPrice && product.discountPrice > 0
          ? product.discountPrice
          : undefined;
      let availableStock = typeof product.stock === "number" ? product.stock : 0;

      if ((size || color) && Array.isArray(product.variants) && product.variants.length > 0) {
        const variant = product.variants.find(
          (v: { size?: string; color?: string; price: number; discountPrice?: number; stock?: number }) =>
            (!size || v.size === size) && (!color || v.color === color)
        );
        if (variant) {
          originalPrice = variant.price;
          dbDiscountPrice =
            variant.discountPrice && variant.discountPrice > 0
              ? variant.discountPrice
              : undefined;
          availableStock =
            typeof variant.stock === "number" ? variant.stock : availableStock;
        }
      }

      if (availableStock < qty) {
        return NextResponse.json(
          {
            error:
              availableStock <= 0
                ? `${product.name} is currently out of stock`
                : `Only ${availableStock} left in stock for ${product.name}`,
          },
          { status: 400 }
        );
      }

      const finalItemPrice = dbDiscountPrice || originalPrice;
      calculatedSubtotal += finalItemPrice * qty;

      verifiedItems.push({
        ...item,
        quantity: qty,
        price: originalPrice,
        discountPrice: dbDiscountPrice,
      });
    }

    // Settings for Delivery Verification
    const settings = await Setting.findOne();
    const verifiedShippingFee = settings
      ? calculatedSubtotal >= settings.freeDeliveryThreshold
        ? 0
        : settings.deliveryCharge
      : 350;

    // Coupon Verification
    let verifiedDiscountAmount = 0;
    let verifiedCouponCode: string | undefined;
    if (couponCode && typeof couponCode === "string") {
      const normalizedCode = couponCode.trim().toUpperCase();
      const coupon = await Coupon.findOne({ code: normalizedCode, isActive: true });
      if (coupon && calculatedSubtotal >= (coupon.minOrderAmount || 0)) {
        verifiedCouponCode = coupon.code;
        if (coupon.discountType === "Percentage") {
          verifiedDiscountAmount = (calculatedSubtotal * coupon.discountValue) / 100;
          if (coupon.maxDiscountAmount && verifiedDiscountAmount > coupon.maxDiscountAmount) {
            verifiedDiscountAmount = coupon.maxDiscountAmount;
          }
        } else {
          verifiedDiscountAmount = coupon.discountValue;
        }
      }
    }

    const calculatedTotalAmount = Math.max(
      0,
      calculatedSubtotal + verifiedShippingFee - verifiedDiscountAmount
    );

    const deliveryNotes =
      typeof customer.deliveryNotes === "string"
        ? customer.deliveryNotes.trim()
        : typeof customer.notes === "string"
        ? customer.notes.trim()
        : "";

    const sanitizedCustomer = {
      name: customer.name.trim(),
      email: customer.email.trim().toLowerCase(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      city: customer.city ? String(customer.city).trim() : "",
      postalCode: customer.postalCode ? String(customer.postalCode).trim() : "",
      notes: deliveryNotes,
    };

    const newOrder = await Order.create({
      customer: sanitizedCustomer,
      deliveryNotes,
      user: userId || null,
      items: verifiedItems,
      totalAmount: calculatedTotalAmount,
      paymentMethod,
      bankSlip: paymentMethod === "BankTransfer" ? bankSlip : undefined,
      couponCode: verifiedCouponCode,
      discountAmount: verifiedDiscountAmount,
      shippingFee: verifiedShippingFee,
    });

    // Atomic Stock Decrement & Sales Count Increment
    for (const item of verifiedItems) {
      if (
        typeof item._id === "string" &&
        (item._id.startsWith("gift-box-") || item._id.startsWith("custom-gift-"))
      ) {
        continue;
      }

      const parts = String(item._id).split("-");
      const prodId = parts[0];
      const size = parts.length > 1 && parts[1] ? parts[1] : undefined;
      const color = parts.length > 2 && parts[2] ? parts[2] : undefined;

      if (size || color) {
        const variantFilter: Record<string, unknown> = { _id: prodId };
        if (size) variantFilter["variants.size"] = size;
        if (color) variantFilter["variants.color"] = color;

        await Product.updateOne(
          variantFilter,
          { $inc: { "variants.$.stock": -item.quantity } }
        );
        await Product.updateOne(
          { _id: prodId },
          { $inc: { salesCount: item.quantity } }
        );
      } else {
        await Product.updateOne(
          { _id: prodId },
          { $inc: { stock: -item.quantity, salesCount: item.quantity } }
        );
      }
    }

    // Clear authenticated user's backend cart after successful order
    if (userId) {
      await Cart.findOneAndUpdate(
        { user: userId },
        { $set: { items: [] } }
      );
    }

    try {
      await sendOrderEmail(newOrder);
    } catch (emailError) {
      console.error("Order Email failed to send:", emailError);
    }

    return NextResponse.json(
      {
        message: "Order placed successfully",
        orderId: newOrder._id,
        totalAmount: calculatedTotalAmount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Checkout API Error:", error);
    return NextResponse.json({ error: "Failed to place order" }, { status: 500 });
  }
}
