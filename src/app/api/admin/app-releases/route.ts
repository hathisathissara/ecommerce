import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  getGitHubConfig,
  githubRequest,
  isGitHubError,
  repositoryPath,
  type GitHubAsset,
  type GitHubRelease,
} from "@/lib/github-releases";
import {
  isSha256,
  parseAppReleaseMetadata,
} from "@/lib/app-release-validation";
import { inspectApkArchive, toBuffer } from "@/lib/apk-validation";
import AppReleaseUpload from "@/models/AppReleaseUpload";
import AppReleaseUploadChunk from "@/models/AppReleaseUploadChunk";
import AppVersion from "@/models/AppVersion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function deleteGitHubRelease(releaseId: number) {
  await githubRequest(repositoryPath(`/releases/${releaseId}`), {
    method: "DELETE",
  });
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
  let createdGitHubRelease: number | null = null;
  let createdDatabaseRelease: string | null = null;
  let previousActiveIds: string[] = [];

  try {
    const body: unknown = await request.json().catch(() => null);
    if (!isRecord(body)) {
      return NextResponse.json(
        { error: "Release details or APK upload are invalid." },
        { status: 400 },
      );
    }
    const metadata = parseAppReleaseMetadata(body.metadata);
    if (typeof body.uploadId !== "string" || !metadata) {
      return NextResponse.json(
        { error: "Release details or APK upload are invalid." },
        { status: 400 },
      );
    }

    await connectDB();
    const upload = await AppReleaseUpload.findById(body.uploadId).lean();
    if (!upload || upload.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "The APK upload session expired. Upload the APK again." },
        { status: 404 },
      );
    }
    const chunkIndexes = await AppReleaseUploadChunk.find({
      sessionId: upload._id,
    })
      .distinct("index");
    if (
      upload.completedChunks.length !== upload.chunkCount ||
      chunkIndexes.length !== upload.chunkCount ||
      !Array.from({ length: upload.chunkCount }, (_, index) =>
        upload.completedChunks.includes(index) && chunkIndexes.includes(index),
      ).every(Boolean)
    ) {
      return NextResponse.json(
        { error: "The APK upload is incomplete. Retry the upload before publishing." },
        { status: 409 },
      );
    }

    const tagName = `v${metadata.latestVersion}`;
    const { token } = getGitHubConfig();
    await AppVersion.init();
    const [existingTag, highestRelease] = await Promise.all([
      githubRequest<GitHubRelease>(
        repositoryPath(`/releases/tags/${encodeURIComponent(tagName)}`),
      ).catch((error: unknown) => {
        if (isGitHubError(error) && error.status === 404) return null;
        throw error;
      }),
      AppVersion.findOne({ platform: metadata.platform })
        .sort({ latestBuildNumber: -1 })
        .select("latestBuildNumber")
        .lean(),
    ]);
    if (existingTag) {
      return NextResponse.json(
        { error: `GitHub release tag ${tagName} already exists.` },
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

    const chunkCache = new Map<number, Buffer>();
    const getChunk = async (index: number) => {
      const cachedChunk = chunkCache.get(index);
      if (cachedChunk) {
        chunkCache.delete(index);
        chunkCache.set(index, cachedChunk);
        return cachedChunk;
      }

      const chunk = await AppReleaseUploadChunk.findOne({
        sessionId: upload._id,
        index,
      })
        .select("data")
        .lean();
      const bytes = chunk ? toBuffer(chunk.data) : null;
      const expectedSize =
        index === upload.chunkCount - 1
          ? upload.fileSize - index * upload.chunkSize
          : upload.chunkSize;
      if (!bytes || bytes.length !== expectedSize) {
        throw new Error(`APK upload chunk ${index} is missing or corrupted.`);
      }
      chunkCache.set(index, bytes);
      if (chunkCache.size > 8) {
        const oldestIndex = chunkCache.keys().next().value;
        if (oldestIndex !== undefined) chunkCache.delete(oldestIndex);
      }
      return bytes;
    };
    const readUploadedRange = async (offset: number, length: number) => {
      if (
        !Number.isSafeInteger(offset) ||
        !Number.isSafeInteger(length) ||
        offset < 0 ||
        length < 0 ||
        offset + length > upload.fileSize
      ) {
        throw new Error("APK archive requested data outside the uploaded file.");
      }

      const output = Buffer.alloc(length);
      let outputOffset = 0;
      while (outputOffset < length) {
        const absoluteOffset = offset + outputOffset;
        const chunkIndex = Math.floor(absoluteOffset / upload.chunkSize);
        const chunk = await getChunk(chunkIndex);
        const chunkOffset = absoluteOffset - chunkIndex * upload.chunkSize;
        const bytesToCopy = Math.min(length - outputOffset, chunk.length - chunkOffset);
        if (bytesToCopy <= 0) {
          throw new Error("APK upload contains an incomplete data chunk.");
        }
        chunk.copy(output, outputOffset, chunkOffset, chunkOffset + bytesToCopy);
        outputOffset += bytesToCopy;
      }
      return output;
    };
    const archiveInspection = await inspectApkArchive(
      upload.fileSize,
      readUploadedRange,
    );
    if (!archiveInspection.valid) {
      return NextResponse.json(
        {
          error: `The uploaded file is not a valid APK archive. ${archiveInspection.reason}`,
        },
        { status: 400 },
      );
    }

    const draft = await githubRequest<GitHubRelease>(
      repositoryPath("/releases"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tag_name: tagName,
          name: tagName,
          body: metadata.releaseNotes,
          draft: true,
          prerelease: false,
        }),
      },
    );
    createdGitHubRelease = draft.id;

    const uploadUrl = new URL(draft.upload_url.replace(/\{\?name,label\}$/, ""));
    if (
      uploadUrl.protocol !== "https:" ||
      uploadUrl.hostname !== "uploads.github.com"
    ) {
      throw new Error("GitHub returned an unexpected asset upload URL.");
    }
    uploadUrl.searchParams.set("name", upload.fileName);

    const hash = createHash("sha256");
    let receivedBytes = 0;
    const source = Readable.from(
      (async function* () {
        for (let index = 0; index < upload.chunkCount; index += 1) {
          yield await getChunk(index);
        }
      })(),
    );
    const boundedStream = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        receivedBytes += chunk.length;
        if (receivedBytes > upload.fileSize) {
          callback(new Error("Uploaded APK exceeded its declared size."));
          return;
        }
        hash.update(chunk);
        callback(null, chunk);
      },
    });

    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ecommerce-app-release-manager",
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Length": String(upload.fileSize),
      },
      body: source.pipe(boundedStream),
      duplex: "half",
      signal: AbortSignal.timeout(30 * 60 * 1000),
    } as unknown as RequestInit);

    if (!uploadResponse.ok) {
      const errorBody = await uploadResponse.json().catch(() => null);
      throw new Error(
        errorBody &&
          typeof errorBody === "object" &&
          "message" in errorBody &&
          typeof errorBody.message === "string"
          ? `GitHub asset upload failed: ${errorBody.message}`
          : `GitHub asset upload failed with HTTP ${uploadResponse.status}.`,
      );
    }

    const asset = (await uploadResponse.json()) as GitHubAsset;
    const sha256 = hash.digest("hex");
    if (
      receivedBytes !== upload.fileSize ||
      asset.size !== upload.fileSize ||
      !isSha256(sha256)
    ) {
      throw new Error("GitHub received an incomplete or invalid APK upload.");
    }

    const published = await githubRequest<GitHubRelease>(
      repositoryPath(`/releases/${draft.id}`),
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft: false }),
      },
    );

    const release = await AppVersion.create({
      ...metadata,
      apkUrl: `/api/mobile/app-update/download?build=${metadata.latestBuildNumber}`,
      // Keep the legacy unique index populated for existing MongoDB deployments.
      cloudinaryPublicId: `github-release-${published.id}`,
      githubReleaseId: published.id,
      githubAssetId: asset.id,
      githubTagName: published.tag_name,
      apkFileName: asset.name,
      fileSize: asset.size,
      sha256,
      releaseDate: published.published_at
        ? new Date(published.published_at)
        : new Date(),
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
    await Promise.all([
      AppReleaseUploadChunk.deleteMany({ sessionId: upload._id }),
      AppReleaseUpload.findByIdAndDelete(upload._id),
    ]);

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
        console.error("Could not roll back a failed app release:", rollbackError);
      }
    }
    if (createdGitHubRelease !== null) {
      try {
        await deleteGitHubRelease(createdGitHubRelease);
      } catch (cleanupError) {
        console.error("Could not remove a failed GitHub release:", cleanupError);
      }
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
    console.error("Failed to publish GitHub app release:", error);
    const message = error instanceof Error ? error.message : "";
    return NextResponse.json(
      { error: message || "Failed to publish the GitHub app release." },
      { status: 502 },
    );
  }
}
