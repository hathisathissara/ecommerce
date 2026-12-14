// src/models/PasswordReset.ts
// Short-lived password reset challenges. One active challenge per email address.
// OTPs and reset tokens are only ever stored as hashes.
import mongoose, { Schema, models } from "mongoose";

const passwordResetSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },

    // OTP challenge (hashed with bcrypt)
    otpHash: { type: String, default: "" },
    otpExpiresAt: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    lastOtpSentAt: { type: Date, default: null },

    // Per-email request throttling (survives serverless cold starts)
    requestCount: { type: Number, default: 0 },
    requestWindowStartedAt: { type: Date, default: null },

    // Issued only after a successful OTP verification
    resetTokenHash: { type: String, default: "" },
    resetTokenExpiresAt: { type: Date, default: null },

    // Housekeeping / auditing
    verifiedAt: { type: Date, default: null },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

const PasswordReset =
  models.PasswordReset || mongoose.model("PasswordReset", passwordResetSchema);

export default PasswordReset;
