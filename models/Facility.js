
const { Schema, model } = require("mongoose");

const facilitySchema = new Schema({
  societyId: Schema.Types.ObjectId,
  name: String,
  capacity: Number,
  isActive: Boolean
});

module.exports = model("Facility", facilitySchema);
