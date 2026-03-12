
const { Schema, model } = require("mongoose");

const paymentSchema = new Schema({
  societyId:          { type: Schema.Types.ObjectId, ref: "Society", required: true },
  userId:             { type: Schema.Types.ObjectId, ref: "User",    required: true },
  billId:             { type: Schema.Types.ObjectId, ref: "MaintenanceBill" },
  bookingId:          { type: Schema.Types.ObjectId, ref: "Booking" },
  amount:             { type: Number, required: true },           // in ₹ (not paise)
  currency:           { type: String, default: "INR" },
  gateway:            { type: String, default: "RAZORPAY" },
  razorpayOrderId:    { type: String },
  razorpayPaymentId:  { type: String },
  razorpaySignature:  { type: String },
  receipt:            { type: String },
  status:             { type: String, enum: ["CREATED", "PENDING", "SUCCESS", "FAILED", "REFUNDED"], default: "CREATED" }
}, { timestamps: true });

// Prevent double-paying the same bill
paymentSchema.index(
  { billId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "SUCCESS" } }
);

module.exports = model("Payment", paymentSchema);