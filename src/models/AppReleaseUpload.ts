import mongoose, { Schema, models } from "mongoose";

const appReleaseUploadSchema = new Schema(
  {
    _id: { type: String, required: true },
    fileName: { type: String, required: true, maxlength: 255 },
    fileSize: { type: Number, required: true, min: 4 },
    chunkSize: { type: Number, required: true },
    chunkCount: { type: Number, required: true },
    completedChunks: { type: [Number], default: [] },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

const AppReleaseUpload =
  models.AppReleaseUpload ||
  mongoose.model("AppReleaseUpload", appReleaseUploadSchema);

export default AppReleaseUpload;
