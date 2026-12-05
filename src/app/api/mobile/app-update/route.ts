import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import AppVersion from "@/models/AppVersion";
import Setting from "@/models/Setting";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const platform = searchParams.get("platform") ?? "android";
  const forDownloadPage = searchParams.get("purpose") === "download";
  if (platform !== "android") {
    return NextResponse.json({ error: "Unsupported platform" }, { status: 400 });
  }

  try {
    await connectDB();
    const release = await AppVersion.findOne({ platform, isActive: true })
      .select(
        "latestVersion latestBuildNumber minimumVersion minimumBuildNumber forceUpdate updateNotificationsEnabled updateMessage apkUrl fileSize sha256 releaseNotes releaseDate githubAssetId",
      )
      .lean();

    if (!release || (!forDownloadPage && release.updateNotificationsEnabled === false)) {
      return NextResponse.json(
        { available: false },
        { status: 200, headers: { "Cache-Control": "public, max-age=60" } },
      );
    }

    const storeName = forDownloadPage
      ? (await Setting.findOne().select("storeName").lean())?.storeName || "The Store"
      : undefined;

    return NextResponse.json(
      {
        available: true,
        ...(forDownloadPage ? { appName: storeName } : {}),
        latestVersion: release.latestVersion,
        latestBuildNumber: release.latestBuildNumber,
        minimumVersion: release.minimumVersion,
        minimumBuildNumber: release.minimumBuildNumber,
        forceUpdate: release.forceUpdate,
        updateNotificationsEnabled: release.updateNotificationsEnabled !== false,
        updateMessage: release.updateMessage,
        apkUrl: release.githubAssetId
          ? new URL(
              `/api/mobile/app-update/download?build=${release.latestBuildNumber}`,
              request.url,
            ).toString()
          : release.apkUrl,
        fileSize: release.fileSize,
        sha256: release.sha256,
        releaseNotes: release.releaseNotes,
        releaseDate: release.releaseDate,
      },
      { status: 200, headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (error) {
    console.error("Mobile app update check failed:", error);
    return NextResponse.json(
      { error: "Unable to check for app updates" },
      { status: 500 },
    );
  }
}
