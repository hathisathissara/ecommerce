// src/models/User.ts
import mongoose, { Schema, models } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String }, // Optional for Google/Facebook OAuth users
    image: { type: String, default: "" },
    provider: {
      type: String,
      enum: ["credentials", "google", "facebook"],
      default: "credentials",
    },
    role: { type: String, default: "customer" },
  },
  { timestamps: true }
);

const User = models.User || mongoose.model("User", userSchema);
export default User;