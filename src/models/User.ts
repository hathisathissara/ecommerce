// src/models/User.ts
import mongoose, { Schema, models } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String },
    // Timestamp of the last password change. Used to invalidate JWT sessions
    // that were issued before a password reset.
    passwordChangedAt: { type: Date, default: null },
    image: { type: String, default: "" },
    phone: { type: String, default: "" }, // Customer phone number
    address: { type: String, default: "" }, // Customer default delivery address
    city: { type: String, default: "" }, // Customer city
    postalCode: { type: String, default: "" }, // Customer postal code
    wishlist: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    provider: {
      type: String,
      enum: ["credentials", "google", "facebook"],
      default: "credentials",
    },
    role: { type: String, default: "customer" },
  },
  { timestamps: true }
);

if (
  models.User &&
  (!models.User.schema.path("phone") ||
    !models.User.schema.path("address") ||
    !models.User.schema.path("city") ||
    !models.User.schema.path("postalCode") ||
    !models.User.schema.path("passwordChangedAt") ||
    !models.User.schema.path("wishlist"))
) {
  delete models.User;
}

const User = models.User || mongoose.model("User", userSchema);
export default User;