const express = require("express");
const Complaint = require("../models/Complaint");
const User = require("../models/User");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const {
  isValidObjectId,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
} = require("../middleware/validate");

const router = express.Router();

// Create
router.post("/", auth, async (req, res) => {
  try {
    const { category, description, priority } = req.body;

    if (!category) {
      return res.status(400).json({ msg: "category is required." });
    }
    if (!COMPLAINT_CATEGORIES.includes(category)) {
      return res.status(400).json({ msg: `category must be one of: ${COMPLAINT_CATEGORIES.join(", ")}.` });
    }
    if (!description || typeof description !== "string" || description.trim().length < 10) {
      return res.status(400).json({ msg: "description must be at least 10 characters." });
    }
    if (priority !== undefined && priority !== null && priority !== "" && !COMPLAINT_PRIORITIES.includes(priority)) {
      return res.status(400).json({ msg: `priority must be one of: ${COMPLAINT_PRIORITIES.join(", ")}.` });
    }

    // Whitelist fields: status/resolvedAt/societyId must never come from the client.
    const user = await User.findById(req.user.id).select("flatId");
    const complaint = await Complaint.create({
      category,
      description: description.trim(),
      ...(priority ? { priority } : {}),
      flatId: user?.flatId || undefined,
      societyId: req.user.societyId,
      userId: req.user.id,
    });
    res.json(complaint);
  } catch (err) {
    console.error("create complaint error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /resiflow/complaints
router.get("/", auth, async (req, res) => {
  try {
    const complaints = await Complaint.find({ societyId: req.user.societyId });
    res.json(complaints);
  } catch (err) {
    console.error("list complaints error:", err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /resiflow/complaints/:id/status
router.patch("/:id/status", auth, role("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ msg: "Invalid complaint ID." });
    }
    if (!status || !COMPLAINT_STATUSES.includes(status)) {
      return res.status(400).json({ msg: `status must be one of: ${COMPLAINT_STATUSES.join(", ")}.` });
    }

    const complaint = await Complaint.findOne({ _id: id, societyId: req.user.societyId });
    if (!complaint) return res.status(404).json({ msg: "Complaint not found." });

    complaint.status = status;
    if (status === "RESOLVED") complaint.resolvedAt = new Date();
    await complaint.save();
    res.json(complaint);
  } catch (err) {
    console.error("update complaint status error:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
