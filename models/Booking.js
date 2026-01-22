
const { Schema, model } = require("mongoose");

const bookingSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  facilityId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  date: Date,
  startTime: String,
  endTime: String,
  status: { type: String, default: "PENDING" }
}, { timestamps: true });

module.exports = model("Booking", bookingSchema);
