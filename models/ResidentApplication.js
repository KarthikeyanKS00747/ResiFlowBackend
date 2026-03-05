const { Schema, model } = require("mongoose");

const residentApplicationSchema = new Schema(
  {
    societyId: { type: Schema.Types.ObjectId, ref: "Society", required: true },
    name:         { type: String, required: true },
    email:        { type: String, required: true },
    phone:        { type: String },
    passwordHash: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED"],
      default: "PENDING"
    },
    // Set to null/unset on resolution so TTL index ignores them.
    // Auto-deletes PENDING applications after 2 weeks.
    expiresAt: { type: Date, default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) }
  },
  { timestamps: true }
);

// TTL index: MongoDB deletes the document when expiresAt is in the past.
// Documents with expiresAt unset (null/undefined) are ignored by the index.
residentApplicationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

// Prevent duplicate pending applications for the same email in the same society.
residentApplicationSchema.index(
  { societyId: 1, email: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" }
  }
);

module.exports = model("ResidentApplication", residentApplicationSchema);
