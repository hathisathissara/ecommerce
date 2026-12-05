import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import AppReleaseUpload from "@/models/AppReleaseUpload";
import AppReleaseUploadChunk from "@/models/AppReleaseUploadChunk";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string; index: string }> };

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id, index: indexText } = await context.params;
    const index = Number(indexText);
    if (!Number.isSafeInteger(index) || index < 0 || !request.body) {
      return NextResponse.json({ error: "APK chunk details are invalid." }, { status: 400 });
    }

    await connectDB();
    const upload = await AppReleaseUpload.findById(id).lean();
    if (!upload || upload.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json({ error: "APK upload session expired." }, { status: 404 });
    }
    if (index >= upload.chunkCount) {
      return NextResponse.json({ error: "APK chunk index is out of range." }, { status: 400 });
    }

    const expectedSize =
      index === upload.chunkCount - 1
        ? upload.fileSize - index * upload.chunkSize
        : upload.chunkSize;
    const declaredLength = Number(request.headers.get("content-length"));
    if (
      Number.isSafeInteger(declaredLength) &&
      declaredLength > 0 &&
      declaredLength !== expectedSize
    ) {
      return NextResponse.json({ error: "APK chunk size is invalid." }, { status: 400 });
    }
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length !== expectedSize) {
      return NextResponse.json({ error: "APK chunk size is invalid." }, { status: 400 });
    }
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const existing = await AppReleaseUploadChunk.findOne({
      sessionId: id,
      index,
    })
      .select("sha256")
      .lean();
    if (existing) {
      if (existing.sha256 !== sha256) {
        return NextResponse.json(
          { error: "This APK chunk was already uploaded with different data." },
          { status: 409 },
        );
      }
      await AppReleaseUpload.updateOne(
        { _id: id },
        { $addToSet: { completedChunks: index } },
      );
      return NextResponse.json({ received: true }, { status: 200 });
    }

    try {
      await AppReleaseUploadChunk.create({
        sessionId: id,
        index,
        sha256,
        data: bytes,
        expiresAt: upload.expiresAt,
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        const duplicate = await AppReleaseUploadChunk.findOne({
          sessionId: id,
          index,
        })
          .select("sha256")
          .lean();
        if (duplicate?.sha256 === sha256) {
          await AppReleaseUpload.updateOne(
            { _id: id },
            { $addToSet: { completedChunks: index } },
          );
          return NextResponse.json({ received: true }, { status: 200 });
        }
        return NextResponse.json(
          { error: "This APK chunk was already uploaded with different data." },
          { status: 409 },
        );
      }
      throw error;
    }

    await AppReleaseUpload.updateOne(
      { _id: id },
      { $addToSet: { completedChunks: index } },
    );
    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Could not save an APK upload chunk:", error);
    return NextResponse.json(
      { error: "Could not save the APK upload chunk." },
      { status: 500 },
    );
  }
}
