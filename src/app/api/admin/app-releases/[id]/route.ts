import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import cloudinary from "@/lib/cloudinary-server";
import { githubRequest, repositoryPath } from "@/lib/github-releases";
import { parseAppReleaseMetadata } from "@/lib/app-release-validation";
import AppVersion from "@/models/AppVersion";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function findRelease(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  await connectDB();
  return AppVersion.findById(id);
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const metadata = parseAppReleaseMetadata(body);
    if (!metadata) {
      return NextResponse.json(
        { error: "Release details are invalid." },
        { status: 400 },
      );
    }

    const release = await findRelease(id);
    if (!release) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    const duplicate = await AppVersion.findOne({
      platform: metadata.platform,
      latestBuildNumber: metadata.latestBuildNumber,
      _id: { $ne: release._id },
    }).lean();
    if (duplicate) {
      return NextResponse.json(
        { error: "A release with this build number already exists." },
        { status: 409 },
      );
    }

    Object.assign(release, metadata);
    await release.save();
    return NextResponse.json({ release });
  } catch (error) {
    console.error("Failed to update app release:", error);
    return NextResponse.json(
      { error: "Failed to update app release." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  let releaseId: string | null = null;
  let wasActive = false;
  let priorActiveIds: string[] = [];

  try {
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const action = isRecord(body) ? body.action : null;
    if (action !== "activate" && action !== "deactivate") {
      return NextResponse.json({ error: "Invalid release action." }, { status: 400 });
    }

    const release = await findRelease(id);
    if (!release) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    releaseId = release._id.toString();
    wasActive = release.isActive;
    if (action === "activate") {
      await AppVersion.init();
      const currentActive = await AppVersion.find({
        platform: release.platform,
        isActive: true,
        _id: { $ne: release._id },
      })
        .select("_id")
        .lean();
      priorActiveIds = currentActive.map((activeRelease) =>
        activeRelease._id.toString(),
      );
      await AppVersion.updateMany(
        { platform: release.platform, isActive: true, _id: { $ne: release._id } },
        { $set: { isActive: false } },
      );
    }
    release.isActive = action === "activate";
    await release.save();
    return NextResponse.json({ release });
  } catch (error) {
    if (releaseId) {
      try {
        await AppVersion.updateOne(
          { _id: releaseId },
          { $set: { isActive: wasActive } },
        );
        if (priorActiveIds.length > 0) {
          await AppVersion.updateMany(
            { _id: { $in: priorActiveIds } },
            { $set: { isActive: true } },
          );
        }
      } catch (rollbackError) {
        console.error("Could not roll back a failed app release status change:", rollbackError);
      }
    }
    console.error("Failed to change app release status:", error);
    return NextResponse.json(
      { error: "Failed to change app release status." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const release = await findRelease(id);
    if (!release) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }
    if (release.isActive) {
      return NextResponse.json(
        { error: "Deactivate this release before deleting it." },
        { status: 409 },
      );
    }

    if (release.githubReleaseId !== undefined) {
      await githubRequest<void>(
        repositoryPath(`/releases/${release.githubReleaseId}`),
        { method: "DELETE" },
      );
    } else {
      const result = await cloudinary.uploader.destroy(
        release.cloudinaryPublicId,
        { resource_type: "raw", invalidate: true },
      );
      if (result.result !== "ok" && result.result !== "not found") {
        return NextResponse.json(
          { error: "Cloudinary could not delete the APK." },
          { status: 502 },
        );
      }
    }

    await release.deleteOne();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Failed to delete app release:", error);
    return NextResponse.json(
      { error: "Failed to delete app release." },
      { status: 500 },
    );
  }
}
