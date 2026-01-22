const mongoose = require("mongoose");

const societySchema = new mongoose.Schema({
  name: String,
  address: String,
  maintenanceRatePerSqFt: Number,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Society", societySchema);
