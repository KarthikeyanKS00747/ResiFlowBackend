
const { Schema, model } = require("mongoose");

const complaintSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  flatId: Schema.Types.ObjectId,
  category: String,
  description: String,
  priority: String,
  status: { type: String, default: "OPEN" },
  resolvedAt: Date
}, { timestamps: true });

module.exports = model("Complaint", complaintSchema);