import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import AppReleaseUpload from "@/models/AppReleaseUpload";

export const runtime = "nodejs";

const MAX_APK_SIZE = 2 * 1024 * 1024 * 1024;
const CHUNK_SIZE = 4 * 1024 * 1024;

function isValidApkName(fileName: string) {
  return (
    fileName.length <= 255 &&
    fileName.toLowerCase().endsWith(".apk") &&
    !/[/\\\r\n\0]/.test(fileName)
  );
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    if (
      body === null ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json({ error: "APK upload details are invalid." }, { status: 400 });
    }
    const input = body as Record<string, unknown>;
    if (
      typeof input.fileName !== "string" ||
      !isValidApkName(input.fileName) ||
      typeof input.fileSize !== "number" ||
      !Number.isSafeInteger(input.fileSize) ||
      input.fileSize < 4 ||
      input.fileSize > MAX_APK_SIZE
    ) {
      return NextResponse.json(
        { error: "Choose an APK file between 4 bytes and 2 GiB." },
        { status: 400 },
      );
    }

    await connectDB();
    const uploadId = randomUUID();
    const upload = await AppReleaseUpload.create({
      _id: uploadId,
      fileName: input.fileName,
      fileSize: input.fileSize,
      chunkSize: CHUNK_SIZE,
      chunkCount: Math.ceil(input.fileSize / CHUNK_SIZE),
      completedChunks: [],
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    return NextResponse.json(
      {
        uploadId: upload._id,
        chunkSize: upload.chunkSize,
        chunkCount: upload.chunkCount,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Could not create an APK upload session:", error);
    return NextResponse.json(
      { error: "Could not prepare the APK upload." },
      { status: 500 },
    );
  }
}
