import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  getGitHubConfig,
  githubRequest,
  isGitHubError,
  repositoryPath,
  type GitHubRelease,
} from "@/lib/github-releases";
import { parseAppReleaseMetadata } from "@/lib/app-release-validation";
import AppVersion from "@/models/AppVersion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_APK_SIZE = 2 * 1024 * 1024 * 1024;
const APK_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function hashGitHubAsset(assetId: number, expectedSize: number) {
  const { owner, repository, token } = getGitHubConfig();
  const response = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/releases/assets/${assetId}`,
    {
      headers: {
        Accept: "application/octet-stream",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ecommerce-app-release-manager",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(30 * 60 * 1000),
      cache: "no-store",
    },
  );
  if (!response.ok || !response.body) {
    throw new Error(`Could not download the GitHub APK asset (HTTP ${response.status}).`);
  }

  const reader = response.body.getReader();
  const hash = createHash("sha256");
  let received = 0;
  const prefix: Uint8Array[] = [];
  let prefixSize = 0;
  while (prefixSize < APK_SIGNATURE.length) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    prefix.push(value);
    prefixSize += value.length;
  }
  const firstBytes = Buffer.concat(prefix.map((chunk) => Buffer.from(chunk)));
  if (
    firstBytes.length < APK_SIGNATURE.length ||
    !firstBytes.subarray(0, APK_SIGNATURE.length).equals(APK_SIGNATURE)
  ) {
    await reader.cancel();
    throw new Error("The selected GitHub asset is not a valid APK archive.");
  }

  hash.update(firstBytes);
  received += firstBytes.length;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    received += value.length;
    if (received > expectedSize) {
      await reader.cancel();
      throw new Error("The GitHub APK asset exceeded its declared file size.");
    }
    hash.update(value);
  }
  if (received !== expectedSize) {
    throw new Error("The GitHub APK asset was incomplete.");
  }
  return hash.digest("hex");
}

export async function GET() {
  try {
    const githubReleases = await githubRequest<GitHubRelease[]>(
      repositoryPath("/releases?per_page=30"),
    );
    const publishedReleases = githubReleases
      .filter(
        (release) =>
          !release.draft &&
          !release.prerelease &&
          typeof release.published_at === "string",
      );
    await connectDB();
    const releaseIds = publishedReleases.map((release) => release.id);
    const synchronized = releaseIds.length
      ? await AppVersion.find({ githubReleaseId: { $in: releaseIds } })
          .select("githubReleaseId")
          .lean()
      : [];
    const synchronizedIds = new Set(
      synchronized.map((release) => release.githubReleaseId),
    );
    const releases = publishedReleases
      .map((release) => {
        const apkAssets = release.assets.filter((asset) =>
          asset.name.toLowerCase().endsWith(".apk"),
        );
        if (apkAssets.length === 0) return null;
        return {
          id: release.id,
          tagName: release.tag_name,
          name: release.name || release.tag_name,
          releaseNotes: release.body || "",
          publishedAt: release.published_at,
          synchronized: synchronizedIds.has(release.id),
          apkAssets: apkAssets.map((asset) => ({
            id: asset.id,
            name: asset.name,
            size: asset.size,
          })),
        };
      })
      .filter((release) => release !== null);
    return NextResponse.json({ releases });
  } catch (error) {
    console.error("Failed to load GitHub app releases:", error);
    return NextResponse.json(
      { error: "Could not load published GitHub releases." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  let createdDatabaseRelease: string | null = null;
  let previousActiveIds: string[] = [];

  try {
    const input: unknown = await request.json().catch(() => null);
    if (!isRecord(input)) {
      return NextResponse.json({ error: "Release selection is invalid." }, { status: 400 });
    }
    const metadata = parseAppReleaseMetadata(input.metadata);
    if (
      !metadata ||
      !Number.isSafeInteger(input.releaseId) ||
      (input.releaseId as number) < 1 ||
      !Number.isSafeInteger(input.assetId) ||
      (input.assetId as number) < 1
    ) {
      return NextResponse.json(
        { error: "Release details or selected asset are invalid." },
        { status: 400 },
      );
    }

    const releaseId = input.releaseId as number;
    const assetId = input.assetId as number;
    const githubRelease = await githubRequest<GitHubRelease>(
      repositoryPath(`/releases/${releaseId}`),
    );
    if (githubRelease.draft || githubRelease.prerelease || !githubRelease.published_at) {
      return NextResponse.json(
        { error: "Only published, non-prerelease GitHub releases can be synchronized." },
        { status: 400 },
      );
    }
    const asset = githubRelease.assets.find((item) => item.id === assetId);
    if (
      !asset ||
      !asset.name.toLowerCase().endsWith(".apk") ||
      !Number.isSafeInteger(asset.size) ||
      asset.size < APK_SIGNATURE.length ||
      asset.size > MAX_APK_SIZE
    ) {
      return NextResponse.json(
        { error: "The selected GitHub release does not contain a valid APK asset." },
        { status: 400 },
      );
    }

    await connectDB();
    await AppVersion.init();
    const [existingRelease, highestRelease] = await Promise.all([
      AppVersion.findOne({
        $or: [
          { githubReleaseId: githubRelease.id },
          { githubTagName: githubRelease.tag_name },
        ],
      })
        .select("_id")
        .lean(),
      AppVersion.findOne({ platform: metadata.platform })
        .sort({ latestBuildNumber: -1 })
        .select("latestBuildNumber")
        .lean(),
    ]);
    if (existingRelease) {
      return NextResponse.json(
        { error: "This GitHub release has already been synchronized." },
        { status: 409 },
      );
    }
    if (
      highestRelease &&
      metadata.latestBuildNumber <= highestRelease.latestBuildNumber
    ) {
      return NextResponse.json(
        { error: "Build number must be greater than every existing release." },
        { status: 409 },
      );
    }

    const sha256 = await hashGitHubAsset(asset.id, asset.size);
    const release = await AppVersion.create({
      ...metadata,
      apkUrl: `/api/mobile/app-update/download?build=${metadata.latestBuildNumber}`,
      // Keep the legacy unique index populated for existing MongoDB deployments.
      cloudinaryPublicId: `github-release-${githubRelease.id}`,
      githubReleaseId: githubRelease.id,
      githubAssetId: asset.id,
      githubTagName: githubRelease.tag_name,
      apkFileName: asset.name,
      fileSize: asset.size,
      sha256,
      releaseDate: new Date(githubRelease.published_at),
      isActive: false,
    });
    createdDatabaseRelease = release._id.toString();

    const currentActive = await AppVersion.find({
      platform: metadata.platform,
      isActive: true,
    })
      .select("_id")
      .lean();
    previousActiveIds = currentActive.map((item) => item._id.toString());
    await AppVersion.updateMany(
      { platform: metadata.platform, isActive: true },
      { $set: { isActive: false } },
    );
    release.isActive = true;
    await release.save();

    return NextResponse.json({ release }, { status: 201 });
  } catch (error) {
    if (createdDatabaseRelease) {
      try {
        await AppVersion.findByIdAndDelete(createdDatabaseRelease);
        if (previousActiveIds.length > 0) {
          await AppVersion.updateMany(
            { _id: { $in: previousActiveIds } },
            { $set: { isActive: true } },
          );
        }
      } catch (rollbackError) {
        console.error("Could not roll back a failed synchronized app release:", rollbackError);
      }
    }
    if (isGitHubError(error) && error.status === 404) {
      return NextResponse.json(
        { error: "The selected GitHub release or APK asset no longer exists." },
        { status: 404 },
      );
    }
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
    console.error("Failed to synchronize GitHub app release:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Could not synchronize the GitHub release.",
      },
      { status: 502 },
    );
  }
}
