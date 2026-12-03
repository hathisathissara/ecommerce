// src/models/Order.ts
import mongoose, { Schema, models } from "mongoose";

const orderSchema = new Schema(
  {
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, default: "" },
      postalCode: { type: String, default: "" },
      notes: { type: String, default: "" },
    },
    deliveryNotes: { type: String, default: "" },
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    items: [
      {
        _id: { type: String, required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true },
        discountPrice: { type: Number },
        quantity: { type: Number, required: true },
        image: { type: String },
        description: { type: String },
      },
    ],
    totalAmount: { type: Number, required: true },
    shippingFee: { type: Number, default: 0 },
    couponCode: { type: String },
    discountAmount: { type: Number, default: 0 },
    paymentMethod: { type: String, enum: ["COD", "BankTransfer"], required: true },
    bankSlip: { type: String }, // Cloudinary Image URL (Bank Transfer only)
    status: { type: String, enum: ["Pending", "Processing", "Shipped", "Cancelled"], default: "Pending" },
  },
  { timestamps: true }
);

if (
  models.Order &&
  (!models.Order.schema.path("customer.city") ||
    !models.Order.schema.path("deliveryNotes"))
) {
  delete models.Order;
}

const Order = models.Order || mongoose.model("Order", orderSchema);
export default Order;