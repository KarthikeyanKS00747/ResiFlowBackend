const mongoose = require("mongoose");

const societySchema = new mongoose.Schema({
  name: String,
  address: String,
  maintenanceRatePerSqFt: Number,
  razorpayKeyId: { type: String, required: true },
  razorpayKeySecret: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Society", societySchema);
