import mongoose, { Schema, models } from "mongoose";

const appReleaseUploadChunkSchema = new Schema(
  {
    sessionId: { type: String, required: true },
    index: { type: Number, required: true, min: 0 },
    sha256: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    data: { type: Buffer, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

appReleaseUploadChunkSchema.index(
  { sessionId: 1, index: 1 },
  { unique: true },
);

const AppReleaseUploadChunk =
  models.AppReleaseUploadChunk ||
  mongoose.model("AppReleaseUploadChunk", appReleaseUploadChunkSchema);

export default AppReleaseUploadChunk;
