
const { Schema, model } = require("mongoose");

const announcementSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  title: String,
  message: String,
  expiryDate: Date
}, { timestamps: true });

module.exports = model("Announcement", announcementSchema);
