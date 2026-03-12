
const { Schema, model } = require("mongoose");

const bookingSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  facilityId: { type: Schema.Types.ObjectId, ref: "Facility" },
  userId: { type: Schema.Types.ObjectId, ref: "User" },
  date: Date,
  startTime: String,
  endTime: String,
  status: { type: String, default: "PENDING" }
}, { timestamps: true });

module.exports = model("Booking", bookingSchema);
