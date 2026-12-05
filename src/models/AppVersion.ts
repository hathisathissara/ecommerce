import mongoose, { Schema, models } from "mongoose";

const appVersionSchema = new Schema(
  {
    platform: { type: String, enum: ["android"], required: true },
    latestVersion: { type: String, required: true },
    latestBuildNumber: { type: Number, required: true, min: 1 },
    minimumVersion: { type: String, required: true },
    minimumBuildNumber: { type: Number, required: true, min: 1 },
    forceUpdate: { type: Boolean, default: false },
    updateNotificationsEnabled: { type: Boolean, default: true },
    updateMessage: { type: String, default: "", maxlength: 500 },
    apkUrl: { type: String, required: true },
    cloudinaryPublicId: { type: String, required: true, unique: true },
    githubReleaseId: { type: Number, sparse: true, unique: true },
    githubAssetId: { type: Number },
    githubTagName: { type: String, maxlength: 128 },
    apkFileName: { type: String, maxlength: 255 },
    fileSize: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true, match: /^[a-f0-9]{64}$/i },
    releaseNotes: { type: String, default: "", maxlength: 5000 },
    isActive: { type: Boolean, default: false },
    releaseDate: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

appVersionSchema.index(
  { platform: 1, latestBuildNumber: 1 },
  { unique: true },
);
appVersionSchema.index(
  { platform: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

const AppVersion =
  models.AppVersion || mongoose.model("AppVersion", appVersionSchema);

export default AppVersion;
