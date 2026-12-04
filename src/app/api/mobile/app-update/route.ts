import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import AppVersion from "@/models/AppVersion";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const platform = new URL(request.url).searchParams.get("platform") ?? "android";
  if (platform !== "android") {
    return NextResponse.json({ error: "Unsupported platform" }, { status: 400 });
  }

  try {
    await connectDB();
    const release = await AppVersion.findOne({ platform, isActive: true })
      .select(
        "latestVersion latestBuildNumber minimumVersion minimumBuildNumber forceUpdate updateMessage apkUrl fileSize sha256 releaseNotes releaseDate",
      )
      .lean();

    if (!release) {
      return NextResponse.json({ available: false }, { status: 200 });
    }

    return NextResponse.json(
      {
        available: true,
        latestVersion: release.latestVersion,
        latestBuildNumber: release.latestBuildNumber,
        minimumVersion: release.minimumVersion,
        minimumBuildNumber: release.minimumBuildNumber,
        forceUpdate: release.forceUpdate,
        updateMessage: release.updateMessage,
        apkUrl: release.apkUrl,
        fileSize: release.fileSize,
        sha256: release.sha256,
        releaseNotes: release.releaseNotes,
        releaseDate: release.releaseDate,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Mobile app update check failed:", error);
    return NextResponse.json(
      { error: "Unable to check for app updates" },
      { status: 500 },
    );
  }
}
