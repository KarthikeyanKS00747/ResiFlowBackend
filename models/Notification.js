
const { Schema, model } = require("mongoose");

const notificationSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  message: String,
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = model("Notification", notificationSchema);
