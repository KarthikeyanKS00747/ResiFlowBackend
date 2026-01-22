const express = require("express");
const Payment = require("../models/Payment");
const Complaint = require("../models/Complaint");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/finance", auth, role("ADMIN"), async (req, res) => {
  const data = await Payment.aggregate([
    { $match: { societyId: req.user.societyId } },
    { $group: { _id: null, total: { $sum: "$amount" } } }
  ]);

  res.json(data);
});

router.get("/complaints", auth, role("ADMIN"), async (req, res) => {
  const stats = await Complaint.aggregate([
    { $match: { societyId: req.user.societyId } },
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]);

  res.json(stats);
});

module.exports = router;
