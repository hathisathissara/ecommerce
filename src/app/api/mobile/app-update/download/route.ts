import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getGitHubConfig } from "@/lib/github-releases";
import AppVersion from "@/models/AppVersion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const build = Number(new URL(request.url).searchParams.get("build"));
  if (!Number.isSafeInteger(build) || build < 1) {
    return NextResponse.json({ error: "Invalid app build." }, { status: 400 });
  }

  try {
    await connectDB();
    const release = await AppVersion.findOne({
      platform: "android",
      isActive: true,
      latestBuildNumber: build,
    })
      .select("githubAssetId apkUrl apkFileName fileSize")
      .lean();
    if (!release) {
      return NextResponse.json({ error: "APK release not found." }, { status: 404 });
    }

    if (release.githubAssetId === undefined) {
      return NextResponse.redirect(release.apkUrl, 302);
    }

    const { owner, repository, token } = getGitHubConfig();
    const response = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/releases/assets/${release.githubAssetId}`,
      {
        headers: {
          Accept: "application/octet-stream",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "ecommerce-app-release-manager",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(30 * 60 * 1000),
        cache: "no-store",
      },
    );
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      const assetUrl = location ? new URL(location) : null;
      if (
        !assetUrl ||
        assetUrl.protocol !== "https:" ||
        !assetUrl.hostname.endsWith(".githubusercontent.com")
      ) {
        return NextResponse.json(
          { error: "GitHub returned an invalid APK download location." },
          { status: 502 },
        );
      }
      return NextResponse.redirect(assetUrl, 302);
    }

    if (!response.ok || !response.body) {
      console.error(
        `GitHub APK download failed with HTTP ${response.status} for build ${build}.`,
      );
      return NextResponse.json(
        { error: "The APK download is temporarily unavailable." },
        { status: 502 },
      );
    }

    const headers = new Headers({
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": `attachment; filename="${(release.apkFileName || `app-${build}.apk`).replace(/["\\\r\n]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (response.headers.has("content-length")) {
      headers.set("Content-Length", response.headers.get("content-length")!);
    } else {
      headers.set("Content-Length", String(release.fileSize));
    }
    return new Response(response.body, { status: 200, headers });
  } catch (error) {
    console.error("Mobile APK proxy failed:", error);
    return NextResponse.json(
      { error: "The APK download is temporarily unavailable." },
      { status: 502 },
    );
  }
}
