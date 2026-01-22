
const { Schema, model } = require("mongoose");

const userSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  name: String,
  email: String,
  phone: String,
  passwordHash: String,
  role: { type: String, enum: ["ADMIN", "RESIDENT"] },
  flatId: { type: Schema.Types.ObjectId, ref: "Flat" },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

userSchema.index({ societyId: 1, email: 1 }, { unique: true });

module.exports = model("User", userSchema);