const crypto = require("crypto");

/**
 * Verify Razorpay payment signature.
 * @param {string} orderId    - razorpay_order_id
 * @param {string} paymentId  - razorpay_payment_id
 * @param {string} signature  - razorpay_signature
 * @param {string} keySecret  - razorpay_key_secret for the society
 * @returns {boolean}
 */
function verifyRazorpaySignature(orderId, paymentId, signature, keySecret) {
  const body = orderId + "|" + paymentId;

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(body)
    .digest("hex");

  // Constant-time comparison so response timing can't leak how many leading
  // characters of a forged signature were correct.
  if (typeof signature !== "string") return false;
  const expected = Buffer.from(expectedSignature, "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

module.exports = verifyRazorpaySignature;
