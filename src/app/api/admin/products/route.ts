// src/app/api/admin/products/route.ts
import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import Category from "@/models/Category";
import Brand from "@/models/Brand";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const getPublicIdFromUrl = (url: string) => {
  try {
    const parts = url.split("/image/upload/");
    if (parts.length < 2) return null;
    const relativePath = parts[1].replace(/^v\d+\//, "");
    return relativePath.split(".")[0];
  } catch {
    return null;
  }
};

interface VariantInput {
  size?: string;
  color?: string;
  price: string | number;
  discountValue?: string | number;
  discountType?: "Percentage" | "Fixed";
  stock?: string | number;
  sku?: string;
}

// The common helper that calculates the discount price (Percentage vs Fixed)
const calculateDiscountPrice = (price: number, val: number, type: string) => {
  if (!val || val <= 0) return null;
  if (type === "Percentage") {
    return Math.round(price - (price * val) / 100);
  }
  return price - val;
};

// Prevent tree shaking of Mongoose models
void Category;
void Brand;

const PRODUCT_SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  "price-asc": { price: 1 },
  "price-desc": { price: -1 },
  name: { name: 1 },
};

// 1. GET - Fetch products (with pagination, search, and catalog filters)
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(searchParams.get("limit") || "10", 10) || 10));
    const search = (searchParams.get("search") || "").trim().slice(0, 100);
    const category = searchParams.get("category") || "";
    const brand = searchParams.get("brand") || "";
    const stock = searchParams.get("stock") || "all";
    const sort = searchParams.get("sort") || "newest";

    if (category && !mongoose.isValidObjectId(category)) {
      return NextResponse.json({ error: "Invalid category filter" }, { status: 400 });
    }
    if (brand && !mongoose.isValidObjectId(brand)) {
      return NextResponse.json({ error: "Invalid brand filter" }, { status: 400 });
    }
    if (!["all", "low", "out", "available"].includes(stock)) {
      return NextResponse.json({ error: "Invalid stock filter" }, { status: 400 });
    }
    if (!Object.hasOwn(PRODUCT_SORTS, sort)) {
      return NextResponse.json({ error: "Invalid sort option" }, { status: 400 });
    }

    const query: Record<string, unknown> = {};
    const filterClauses: Record<string, unknown>[] = [];

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const [matchingCategories, matchingBrands] = await Promise.all([
        Category.find({ name: { $regex: escapedSearch, $options: "i" } }).select("_id"),
        Brand.find({ name: { $regex: escapedSearch, $options: "i" } }).select("_id"),
      ]);
      filterClauses.push({
        $or: [
          { name: { $regex: escapedSearch, $options: "i" } },
          { sku: { $regex: escapedSearch, $options: "i" } },
          { "variants.sku": { $regex: escapedSearch, $options: "i" } },
          ...(matchingCategories.length
            ? [{ category: { $in: matchingCategories.map((item) => item._id) } }]
            : []),
          ...(matchingBrands.length
            ? [{ brand: { $in: matchingBrands.map((item) => item._id) } }]
            : []),
        ],
      });
    }

    if (category) query.category = category;
    if (brand) query.brand = brand;
    const variantsSize = { $size: { $ifNull: ["$variants", []] } };
    if (stock === "low") {
      filterClauses.push({
        $or: [
          {
            $expr: {
              $and: [
                { $eq: [variantsSize, 0] },
                { $lte: ["$stock", { $ifNull: ["$lowStockAlert", 5] }] },
              ],
            },
          },
          {
            $expr: {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: { $ifNull: ["$variants", []] },
                      as: "variant",
                      cond: {
                        $lte: ["$$variant.stock", { $ifNull: ["$lowStockAlert", 5] }],
                      },
                    },
                  },
                },
                0,
              ],
            },
          },
        ],
      });
    } else if (stock === "out") {
      filterClauses.push({
        $or: [
          {
            $expr: {
              $and: [{ $eq: [variantsSize, 0] }, { $lte: ["$stock", 0] }],
            },
          },
          { variants: { $elemMatch: { stock: { $lte: 0 } } } },
        ],
      });
    } else if (stock === "available") {
      filterClauses.push({
        $or: [
          {
            $expr: {
              $and: [{ $eq: [variantsSize, 0] }, { $gt: ["$stock", 0] }],
            },
          },
          { variants: { $elemMatch: { stock: { $gt: 0 } } } },
        ],
      });
    }

    if (filterClauses.length) query.$and = filterClauses;

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate("category", "name")
        .populate("brand", "name")
        .sort(PRODUCT_SORTS[sort])
        .skip(skip)
        .limit(limit),
      Product.countDocuments(query)
    ]);

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      products,
      total,
      page,
      totalPages
    }, { status: 200 });
  } catch (error) {
    console.error("GET Products Error:", error);
    return NextResponse.json({ error: "Failed to fetch products", details: String(error) }, { status: 500 });
  }
}

// 2. POST - Create new product
export async function POST(req: Request) {
  try {
    await connectDB();
    const body = await req.json();
    const { 
      name, sku, shortDescription, description, category, subCategory, brand, tags,
      price, discountValue, discountType, tax,
      stock, lowStockAlert, stockStatus, barcode, trackInventory,
      variants, images, isGiftItem 
    } = body;

    if (!name || !description || !price || !images || images.length === 0 || !category || stock === undefined) {
      return NextResponse.json({ error: "All required fields must be filled" }, { status: 400 });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    // Base discount price calculation
    const baseDiscountPrice = calculateDiscountPrice(Number(price), Number(discountValue), discountType);

    const newProduct = await Product.create({
      name,
      slug,
      sku: sku || undefined,
      shortDescription,
      description,
      category,
      subCategory: subCategory || undefined,
      brand: (brand && brand !== "") ? brand : null,
      tags: tags || [],
      price: Number(price),
      discountValue: Number(discountValue),
      discountType,
      discountPrice: baseDiscountPrice,
      tax: tax ? Number(tax) : 0,
      stock: Number(stock),
      lowStockAlert: lowStockAlert ? Number(lowStockAlert) : 5,
      stockStatus,
      barcode: barcode || undefined,
      trackInventory: Boolean(trackInventory),
      isGiftItem: Boolean(isGiftItem),
      images,
      // Discount prices of variants are automatically calculated and served
      variants: (variants || []).map((v: VariantInput) => ({
        size: v.size || undefined,
        color: v.color || undefined,
        price: Number(v.price),
        discountValue: Number(v.discountValue || 0),
        discountType: v.discountType || "Percentage",
        discountPrice: calculateDiscountPrice(Number(v.price), Number(v.discountValue), v.discountType || "Percentage"),
        stock: Number(v.stock || 0),
        sku: v.sku || undefined
      })),
    });

    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    console.error("Product Error:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

// 3. PUT - Update product
export async function PUT(req: Request) {
  try {
    await connectDB();
    const body = await req.json();
    const { 
      productId, name, sku, shortDescription, description, category, subCategory, brand, tags,
      price, discountValue, discountType, tax,
      stock, lowStockAlert, stockStatus, barcode, trackInventory,
      variants, images, isGiftItem 
    } = body;

    if (!productId || !name || !description || !price || !category || stock === undefined) {
      return NextResponse.json({ error: "Required fields are missing" }, { status: 400 });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    // Delete removed images from Cloudinary
    const oldImages = product.images || [];
    const imagesToDelete = oldImages.filter((img: string) => !images.includes(img));
    if (imagesToDelete.length > 0) {
      try {
        for (const imageUrl of imagesToDelete) {
          const publicId = getPublicIdFromUrl(imageUrl);
          if (publicId) await cloudinary.uploader.destroy(publicId);
        }
      } catch (cloudinaryError) {
        console.error("Cloudinary Delete Error on Update:", cloudinaryError);
      }
    }

    // Base discount price calculation
    const baseDiscountPrice = calculateDiscountPrice(Number(price), Number(discountValue), discountType);

    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      {
        name,
        slug,
        sku: sku || undefined,
        shortDescription,
        description,
        category,
        subCategory: subCategory || undefined,
        brand: (brand && brand !== "") ? brand : null,
        tags: tags || [],
        price: Number(price),
        discountValue: Number(discountValue),
        discountType,
        discountPrice: baseDiscountPrice,
        tax: tax ? Number(tax) : 0,
        stock: Number(stock),
        lowStockAlert: lowStockAlert ? Number(lowStockAlert) : 5,
        stockStatus,
        barcode: barcode || undefined,
        trackInventory: Boolean(trackInventory),
        isGiftItem: Boolean(isGiftItem),
        images,
        variants: (variants || []).map((v: VariantInput) => ({
          size: v.size || undefined,
          color: v.color || undefined,
          price: Number(v.price),
          discountValue: Number(v.discountValue || 0),
          discountType: v.discountType || "Percentage",
          discountPrice: calculateDiscountPrice(Number(v.price), Number(v.discountValue), v.discountType || "Percentage"),
          stock: Number(v.stock || 0),
          sku: v.sku || undefined
        })),
      },
      { new: true }
    );

    return NextResponse.json(updatedProduct, { status: 200 });
  } catch (error) {
    console.error("Update error:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

// 4. DELETE - Delete product
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();
    const productId = req.nextUrl.searchParams.get("id");

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    try {
      for (const imageUrl of product.images) {
        const publicId = getPublicIdFromUrl(imageUrl);
        if (publicId) await cloudinary.uploader.destroy(publicId);
      }
    } catch (cloudinaryError) {
      console.error("Cloudinary Delete Error:", cloudinaryError);
    }

    await Product.findByIdAndDelete(productId);
    return NextResponse.json({ message: "Product deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Failed to delete product:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}