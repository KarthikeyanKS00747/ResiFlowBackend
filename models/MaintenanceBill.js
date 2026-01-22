
const { Schema, model } = require("mongoose");

const billSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  flatId: { type: Schema.Types.ObjectId, ref: "Flat" },
  month: Number,
  year: Number,
  amount: Number,
  dueDate: Date,
  status: { type: String, default: "UNPAID" }
});

billSchema.index({ flatId: 1, month: 1, year: 1 }, { unique: true });

module.exports = model("MaintenanceBill", billSchema);