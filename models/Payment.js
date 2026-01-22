
const { Schema, model } = require("mongoose");

const paymentSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  billId: Schema.Types.ObjectId,
  amount: Number,
  gateway: String,
  transactionId: String,
  status: String,
  paidAt: Date
});

module.exports = model("Payment", paymentSchema);