const { Schema, model } = require("mongoose");

const tokenBlacklistSchema = new Schema({
  token:     { type: String, required: true, unique: true },
  // Set to the JWT's own exp so the record is cleaned up automatically
  // once the token would have expired anyway.
  expiresAt: { type: Date, required: true }
});

// TTL: MongoDB removes the document at expiresAt
tokenBlacklistSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = model("TokenBlacklist", tokenBlacklistSchema);
