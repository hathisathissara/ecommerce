import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import AppReleaseUpload from "@/models/AppReleaseUpload";
import AppReleaseUploadChunk from "@/models/AppReleaseUploadChunk";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectDB();
    const upload = await AppReleaseUpload.findById(id)
      .select("fileName fileSize chunkSize chunkCount completedChunks expiresAt")
      .lean();
    if (!upload) {
      return NextResponse.json({ error: "APK upload session not found." }, { status: 404 });
    }
    return NextResponse.json({ upload });
  } catch (error) {
    console.error("Could not read the APK upload session:", error);
    return NextResponse.json(
      { error: "Could not read the APK upload session." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectDB();
    await Promise.all([
      AppReleaseUploadChunk.deleteMany({ sessionId: id }),
      AppReleaseUpload.findByIdAndDelete(id),
    ]);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Could not delete the APK upload session:", error);
    return NextResponse.json(
      { error: "Could not clean up the APK upload session." },
      { status: 500 },
    );
  }
}
