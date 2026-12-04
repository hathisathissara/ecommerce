import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary-server";
import { isSha256 } from "@/lib/app-release-validation";

export const runtime = "nodejs";

const MAX_APK_SIZE = 100_000_000;

export async function POST(request: Request) {
  try {
    const { fileName, fileSize, sha256 } = await request.json();
    if (
      typeof fileName !== "string" ||
      !fileName.toLowerCase().endsWith(".apk") ||
      fileName.includes("/") ||
      fileName.includes("\\") ||
      typeof fileSize !== "number" ||
      !Number.isSafeInteger(fileSize) ||
      fileSize < 1 ||
      fileSize > MAX_APK_SIZE ||
      !isSha256(sha256)
    ) {
      return NextResponse.json(
        { error: "Choose a valid APK file under 100 MB." },
        { status: 400 },
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      console.error("Cloudinary is not configured for APK uploads.");
      return NextResponse.json(
        { error: "APK uploads are not configured." },
        { status: 503 },
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `${randomUUID()}.apk`;
    const context = `sha256=${sha256.toLowerCase()}|apk_bytes=${fileSize}`;
    const params = {
      context,
      folder: "app-releases",
      overwrite: false,
      public_id: publicId,
      timestamp,
    };

    return NextResponse.json({
      cloudName,
      apiKey,
      signature: cloudinary.utils.api_sign_request(params, apiSecret),
      timestamp,
      folder: "app-releases",
      publicId,
      context,
      overwrite: false,
    });
  } catch (error) {
    console.error("Could not sign APK upload:", error);
    return NextResponse.json(
      { error: "Could not prepare APK upload." },
      { status: 500 },
    );
  }
}
