// src/app/api/mobile/home/route.ts
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Category from "@/models/Category";
import Banner from "@/models/Banner";
import Product from "@/models/Product";
import Brand from "@/models/Brand";

export async function GET() {
  try {
    await connectDB();

    // Fetch all storefront home data concurrently for fast mobile loading
    const [categories, banners, brands, flashOffers, bestSellers, newArrivals] = await Promise.all([
      Category.find({ isActive: true }).sort({ createdAt: 1 }),
      Banner.find({ isActive: true }),
      Brand.find().sort({ name: 1 }),
      Product.find({ discountPrice: { $gt: 0 } }).populate("category", "name").limit(6),
      Product.find().populate("category", "name").limit(6).sort({ salesCount: -1 }),
      Product.find().populate("category", "name").limit(10).sort({ createdAt: -1 }),
    ]);

    return NextResponse.json({
      categories,
      banners,
      brands,
      flashOffers,
      bestSellers,
      newArrivals,
    }, { status: 200 });
    
  } catch (error) {
    console.error("Mobile Home API Error:", error);
    return NextResponse.json({ error: "Failed to load mobile home data" }, { status: 500 });
  }
}