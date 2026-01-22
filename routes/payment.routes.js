const express = require("express");
const Payment = require("../models/Payment");
const MaintenanceBill = require("../models/MaintenanceBill");
const auth = require("../middleware/authMiddleware");

const router = express.Router();

// Fake payment initiation
router.post("/pay/:billId", auth, async (req, res) => {
  const bill = await MaintenanceBill.findById(req.params.billId);

  if (!bill) return res.status(404).json({ msg: "Bill not found" });

  // pretend gateway
  const fakeTxnId = "TXN-" + Date.now();

  const payment = await Payment.create({
    societyId: req.user.societyId,
    userId: req.user.id,
    billId: bill._id,
    amount: bill.amount,
    gateway: "DUMMY",
    transactionId: fakeTxnId,
    status: "SUCCESS",
    paidAt: new Date()
  });

  bill.status = "PAID";
  await bill.save();

  res.json({ msg: "Payment successful (dummy)", payment });
});

module.exports = router;
