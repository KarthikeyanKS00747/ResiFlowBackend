const crypto = require("crypto");

/**
 * Verify Razorpay payment signature.
 * @param {string} orderId    - razorpay_order_id
 * @param {string} paymentId  - razorpay_payment_id
 * @param {string} signature  - razorpay_signature
 * @returns {boolean}
 */
function verifyRazorpaySignature(orderId, paymentId, signature) {
  const body = orderId + "|" + paymentId;

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest("hex");

  return expectedSignature === signature;
}

module.exports = verifyRazorpaySignature;
