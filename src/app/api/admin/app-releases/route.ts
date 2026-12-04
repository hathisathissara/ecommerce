import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import cloudinary from "@/lib/cloudinary-server";
import {
  isSha256,
  parseAppReleaseMetadata,
} from "@/lib/app-release-validation";
import AppVersion from "@/models/AppVersion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function removeUnusedUpload(publicId: string) {
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "raw",
      invalidate: true,
    });
  } catch (error) {
    console.error("Could not clean up an unused APK upload:", error);
  }
}

export async function GET() {
  try {
    await connectDB();
    const [releases, total] = await Promise.all([
      AppVersion.find({ platform: "android" })
        .sort({ releaseDate: -1 })
        .limit(100)
        .lean(),
      AppVersion.countDocuments({ platform: "android" }),
    ]);
    return NextResponse.json({ releases, total });
  } catch (error) {
    console.error("Failed to load app releases:", error);
    return NextResponse.json(
      { error: "Failed to load app releases." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let uploadedPublicId: string | null = null;
  let createdReleaseId: string | null = null;
  let previousActiveId: string | null = null;

  try {
    const input: unknown = await request.json().catch(() => null);
    const metadata = parseAppReleaseMetadata(input);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return NextResponse.json(
        { error: "Release details or APK metadata are invalid." },
        { status: 400 },
      );
    }
    const body = input as Record<string, unknown>;
    const publicId = body.cloudinaryPublicId;
    const fileSize = body.fileSize;
    const sha256 = body.sha256;
    const activateImmediately = body.activateImmediately === true;

    if (
      !metadata ||
      typeof publicId !== "string" ||
      publicId.length > 255 ||
      typeof fileSize !== "number" ||
      !Number.isSafeInteger(fileSize) ||
      fileSize < 1 ||
      fileSize > 100_000_000 ||
      !isSha256(sha256)
    ) {
      return NextResponse.json(
        { error: "Release details or APK metadata are invalid." },
        { status: 400 },
      );
    }

    const resource = await cloudinary.api.resource(publicId, {
      resource_type: "raw",
    });
    const customContext = resource.context?.custom ?? {};
    const isInReleaseFolder =
      resource.asset_folder === "app-releases" ||
      resource.public_id.startsWith("app-releases/");
    const hasApkExtension = resource.public_id
      .split("/")
      .at(-1)
      ?.toLowerCase()
      .endsWith(".apk");
    if (isInReleaseFolder) uploadedPublicId = resource.public_id;

    if (
      resource.resource_type !== "raw" ||
      !isInReleaseFolder ||
      !hasApkExtension ||
      resource.bytes !== fileSize ||
      String(customContext.sha256 ?? "") !== sha256.toLowerCase() ||
      String(customContext.apk_bytes ?? "") !== String(fileSize) ||
      typeof resource.secure_url !== "string" ||
      !resource.secure_url.startsWith("https://")
    ) {
      if (uploadedPublicId) {
        await removeUnusedUpload(uploadedPublicId);
        uploadedPublicId = null;
      }
      return NextResponse.json(
        { error: "The uploaded file could not be verified as the signed APK." },
        { status: 400 },
      );
    }

    await connectDB();
    await AppVersion.init();
    const highestRelease = await AppVersion.findOne({
      platform: metadata.platform,
    })
      .sort({ latestBuildNumber: -1 })
      .select("latestBuildNumber")
      .lean();
    if (
      highestRelease &&
      metadata.latestBuildNumber <= highestRelease.latestBuildNumber
    ) {
      if (uploadedPublicId) {
        await removeUnusedUpload(uploadedPublicId);
        uploadedPublicId = null;
      }
      return NextResponse.json(
        { error: "Build number must be greater than every existing release." },
        { status: 409 },
      );
    }

    const release = await AppVersion.create({
      ...metadata,
      apkUrl: resource.secure_url,
      cloudinaryPublicId: resource.public_id,
      fileSize,
      sha256: sha256.toLowerCase(),
      isActive: false,
    });
    createdReleaseId = release._id.toString();

    if (activateImmediately) {
      const previousActive = await AppVersion.findOne({
        platform: metadata.platform,
        isActive: true,
      })
        .select("_id")
        .lean();
      previousActiveId = previousActive?._id.toString() ?? null;
      await AppVersion.updateMany(
        { platform: metadata.platform, isActive: true },
        { $set: { isActive: false } },
      );
      release.isActive = true;
      await release.save();
    }

    return NextResponse.json({ release }, { status: 201 });
  } catch (error) {
    if (createdReleaseId) {
      try {
        await AppVersion.findByIdAndDelete(createdReleaseId);
        if (previousActiveId) {
          await AppVersion.updateOne(
            { _id: previousActiveId },
            { $set: { isActive: true } },
          );
        }
      } catch (rollbackError) {
        console.error("Could not roll back a failed app release:", rollbackError);
      }
    }
    if (uploadedPublicId) await removeUnusedUpload(uploadedPublicId);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { error: "A release with this build number already exists." },
        { status: 409 },
      );
    }
    console.error("Failed to create app release:", error);
    return NextResponse.json(
      { error: "Failed to create app release." },
      { status: 500 },
    );
  }
}
