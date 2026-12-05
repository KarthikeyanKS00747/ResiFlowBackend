const express = require("express");
const Razorpay = require("razorpay");
const Payment = require("../models/Payment");
const MaintenanceBill = require("../models/MaintenanceBill");
const Society = require("../models/Society");
const User = require("../models/User");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const verifyRazorpaySignature = require("../utils/verifyRazorpay");
const { isValidObjectId } = require("../middleware/validate");
const { decrypt } = require("../utils/encrypt");

const router = express.Router();

// Helper to get Razorpay instance for a specific society
async function getRazorpayForSociety(societyId) {
  const society = await Society.findById(societyId);
  if (!society) throw new Error("Society not found");
  if (!society.razorpayKeyId || !society.razorpayKeySecret) {
    throw new Error("Razorpay credentials not configured for this society");
  }

  return new Razorpay({
    key_id: society.razorpayKeyId,
    key_secret: decrypt(society.razorpayKeySecret), // decrypt before use
  });
}

// ─── GET /resiflow/payments — admin sees all, resident sees own ──────────────
router.get("/", auth, async (req, res) => {
  try {
    const query = { societyId: req.user.societyId };
    if (req.user.role === "RESIDENT") query.userId = req.user.id;

    const payments = await Payment.find(query)
      .populate("userId", "name email")
      .populate("billId", "month year amount status flatId")
      .sort({ createdAt: -1 });

    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /resiflow/payments/key — frontend needs the public key ──────────────
router.get("/key", auth, async (req, res) => {
  try {
    const society = await Society.findById(req.user.societyId);
    if (!society || !society.razorpayKeyId) {
      return res.status(400).json({ msg: "Razorpay credentials not configured for this society." });
    }
    res.json({ key: society.razorpayKeyId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /resiflow/payments/create-order/:billId ────────────────────────────
//  Step 1: Backend creates a Razorpay order and stores a CREATED payment record
router.post("/create-order/:billId", auth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.billId)) {
      return res.status(400).json({ msg: "Invalid bill ID." });
    }

    // Tenant isolation: the bill must belong to the caller's society, and a
    // resident may only pay the bill for the flat they are assigned to.
    const billQuery = { _id: req.params.billId, societyId: req.user.societyId };
    if (req.user.role === "RESIDENT") {
      const user = await User.findById(req.user.id).select("flatId");
      if (!user || !user.flatId) return res.status(404).json({ msg: "Bill not found." });
      billQuery.flatId = user.flatId;
    }

    const bill = await MaintenanceBill.findOne(billQuery);
    if (!bill) return res.status(404).json({ msg: "Bill not found." });
    if (bill.status === "PAID") return res.status(400).json({ msg: "Bill is already paid." });

    // Prevent duplicate — if a CREATED payment already exists for this bill, reuse it
    let payment = await Payment.findOne({
      billId: bill._id,
      userId: req.user.id,
      status: "CREATED"
    });

    if (payment) {
      // Return the existing order so frontend can retry checkout
      return res.json({
        orderId: payment.razorpayOrderId,
        amount: payment.amount * 100,   // paise
        currency: payment.currency,
        paymentId: payment._id
      });
    }

    // Get society-specific Razorpay instance
    const razorpay = await getRazorpayForSociety(req.user.societyId);

    // Create Razorpay order (amount in paise)
    // receipt max 40 chars: "r_" (2) + last 16 of billId (16) + "_" (1) + last 10 of timestamp (10) = 29
    const receipt = `r_${bill._id.toString().slice(-16)}_${Date.now().toString().slice(-10)}`;
    const order = await razorpay.orders.create({
      amount: bill.amount * 100,
      currency: "INR",
      receipt
    });

    // Store payment record as CREATED
    payment = await Payment.create({
      societyId: req.user.societyId,
      userId: req.user.id,
      billId: bill._id,
      amount: bill.amount,
      currency: "INR",
      gateway: "RAZORPAY",
      razorpayOrderId: order.id,
      receipt,
      status: "CREATED"
    });

    res.json({
      orderId: order.id,
      amount: order.amount,         // paise
      currency: order.currency,
      paymentId: payment._id
    });
  } catch (err) {
    console.error("create-order error:", err);
    // Razorpay SDK errors carry the gateway's HTTP status; surface them as a
    // 502 (upstream failure) instead of a generic 500 with the raw error.
    if (err && err.statusCode && err.error) {
      const msg = err.statusCode === 401
        ? "Payment gateway rejected this society's Razorpay credentials."
        : "Payment gateway error. Please try again.";
      return res.status(502).json({ msg });
    }
    res.status(500).json({ error: "Could not create payment order." });
  }
});

// ─── POST /resiflow/payments/verify ──────────────────────────────────────────
//  Step 2: After Razorpay checkout, frontend sends the response here for verification
router.post("/verify", auth, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ msg: "Missing payment verification fields." });
    }

    // Get society's Razorpay key secret for verification
    const society = await Society.findById(req.user.societyId);
    if (!society || !society.razorpayKeySecret) {
      return res.status(400).json({ msg: "Razorpay credentials not configured for this society." });
    }

    // Verify signature with society-specific secret (decrypt before use)
    const isValid = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      decrypt(society.razorpayKeySecret)
    );

    if (!isValid) {
      // Mark payment as FAILED
      await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id, userId: req.user.id },
        { status: "FAILED" }
      );
      return res.status(400).json({ success: false, msg: "Payment verification failed. Signature mismatch." });
    }

    // Find and update payment record
    const payment = await Payment.findOne({
      razorpayOrderId: razorpay_order_id,
      userId: req.user.id
    });

    if (!payment) return res.status(404).json({ msg: "Payment record not found." });
    if (payment.status === "SUCCESS") return res.json({ success: true, msg: "Payment already verified.", payment });

    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    payment.status = "SUCCESS";
    await payment.save();

    // Mark the bill as PAID
    if (payment.billId) {
      await MaintenanceBill.findByIdAndUpdate(payment.billId, { status: "PAID" });
    }

    res.json({ success: true, msg: "Payment verified and bill marked as paid.", payment });
  } catch (err) {
    console.error("verify error:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
