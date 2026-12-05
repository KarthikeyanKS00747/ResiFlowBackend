const express = require("express");
const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const Complaint = require("../models/Complaint");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Aggregation pipelines bypass Mongoose casting, so the societyId from the JWT
// (a string) must be converted to an ObjectId or $match never matches.
const societyObjectId = (req) => new mongoose.Types.ObjectId(req.user.societyId);

// GET /resiflow/reports/finance — collected amount (successful payments only)
router.get("/finance", auth, role("ADMIN"), async (req, res) => {
  try {
    const data = await Payment.aggregate([
      { $match: { societyId: societyObjectId(req), status: "SUCCESS" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]);
    res.json(data);
  } catch (err) {
    console.error("finance report error:", err);
    res.status(500).json({ error: "Failed to build finance report." });
  }
});

// GET /resiflow/reports/complaints — complaint counts by status
router.get("/complaints", auth, role("ADMIN"), async (req, res) => {
  try {
    const stats = await Complaint.aggregate([
      { $match: { societyId: societyObjectId(req) } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    res.json(stats);
  } catch (err) {
    console.error("complaints report error:", err);
    res.status(500).json({ error: "Failed to build complaints report." });
  }
});

module.exports = router;
