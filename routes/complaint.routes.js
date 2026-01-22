const express = require("express");
const Complaint = require("../models/Complaint");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Create
router.post("/", auth, async (req, res) => {
  const complaint = await Complaint.create({
    ...req.body,
    societyId: req.user.societyId,
    userId: req.user.id
  });

  res.json(complaint);
});

// List
router.get("/", auth, async (req, res) => {
  const complaints = await Complaint.find({
    societyId: req.user.societyId
  });

  res.json(complaints);
});

// Update status (admin)
router.patch("/:id/status", auth, role("ADMIN"), async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  c.status = req.body.status;
  if (req.body.status === "RESOLVED") c.resolvedAt = new Date();
  await c.save();
  res.json(c);
});

module.exports = router;
