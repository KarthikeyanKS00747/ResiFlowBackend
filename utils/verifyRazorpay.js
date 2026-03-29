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

  return expectedSignature === signature;
}

module.exports = verifyRazorpaySignature;
