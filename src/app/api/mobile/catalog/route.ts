import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Category from "@/models/Category";
import Product from "@/models/Product";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDB();

    const [products, categories] = await Promise.all([
      Product.find()
        .populate("category", "name")
        .populate("brand", "name")
        .sort({ createdAt: -1 }),
      Category.find({ isActive: true }).sort({ name: 1 }),
    ]);

    return NextResponse.json({ products, categories }, { status: 200 });
  } catch (error) {
    console.error("Mobile Catalog API Error:", error);
    return NextResponse.json(
      { error: "Failed to load mobile catalog" },
      { status: 500 },
    );
  }
}
