
const { Schema, model } = require("mongoose");

const flatSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  block: String,
  flatNumber: String,
  areaSqFt: Number,
  occupancyType: String
});

module.exports = model("Flat", flatSchema);