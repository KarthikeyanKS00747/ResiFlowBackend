
const { Schema, model } = require("mongoose");

const paymentSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  bookingId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  billId: Schema.Types.ObjectId,
  amount: Number,
  gateway: String,
  transactionId: String,
  receipt: String,
  status: String
}, { timestamps: true });

module.exports = model("Payment", paymentSchema);