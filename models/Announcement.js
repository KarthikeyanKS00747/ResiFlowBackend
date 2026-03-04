
const { Schema, model } = require("mongoose");

const announcementSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  title: String,
  message: String,
  expiryDate: Date,
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = model("Announcement", announcementSchema);
