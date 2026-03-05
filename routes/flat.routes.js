const express = require("express");
const Flat = require("../models/Flat");
const User = require("../models/User");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Create flat (admin)
// POST /resiflow/flats
router.post("/", auth, role("ADMIN"), async (req, res) => {
  try {
    const flat = await Flat.create({
      ...req.body,
      societyId: req.user.societyId
    });
    res.json(flat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all flats (with optional occupant info)
// GET /resiflow/flats
router.get("/", auth, async (req, res) => {
  try {
    const flats = await Flat.find({ societyId: req.user.societyId });

    // Attach current occupant to each flat
    const residents = await User.find({
      societyId: req.user.societyId,
      role: "RESIDENT",
      flatId: { $in: flats.map(f => f._id) }
    }).select("name email flatId");

    const occupantMap = {};
    for (const r of residents) {
      occupantMap[r.flatId.toString()] = { id: r._id, name: r.name, email: r.email };
    }

    const result = flats.map(f => ({
      ...f.toObject(),
      occupant: occupantMap[f._id.toString()] || null
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List residents who have no flat assigned (admin)
// GET /resiflow/flats/unassigned-residents
router.get("/unassigned-residents", auth, role("ADMIN"), async (req, res) => {
  try {
    const residents = await User.find({
      societyId: req.user.societyId,
      role: "RESIDENT",
      $or: [{ flatId: null }, { flatId: { $exists: false } }]
    }).select("name email phone createdAt");

    res.json(residents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Assign a flat to a resident (admin)
// PATCH /resiflow/flats/:flatId/assign
router.patch("/:flatId/assign", auth, role("ADMIN"), async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ msg: "userId is required." });

    const flat = await Flat.findOne({ _id: req.params.flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    const resident = await User.findOne({ _id: userId, societyId: req.user.societyId, role: "RESIDENT" });
    if (!resident) return res.status(404).json({ msg: "Resident not found in this society." });

    // Check if another resident already occupies this flat
    const currentOccupant = await User.findOne({
      flatId: flat._id,
      _id: { $ne: userId }
    }).select("name email");
    if (currentOccupant) {
      return res.status(409).json({
        msg: `Flat is already assigned to ${currentOccupant.name} (${currentOccupant.email}). Unassign them first.`
      });
    }

    // Free previous flat if the resident was already assigned somewhere else
    const previousFlatId = resident.flatId;
    resident.flatId = flat._id;
    await resident.save();

    res.json({
      msg: "Flat assigned successfully.",
      resident: { id: resident._id, name: resident.name },
      flat: { id: flat._id, block: flat.block, flatNumber: flat.flatNumber },
      previousFlatId: previousFlatId || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unassign a flat from its current occupant (admin)
// PATCH /resiflow/flats/:flatId/unassign
router.patch("/:flatId/unassign", auth, role("ADMIN"), async (req, res) => {
  try {
    const flat = await Flat.findOne({ _id: req.params.flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    const resident = await User.findOne({ flatId: flat._id });
    if (!resident) return res.status(404).json({ msg: "No resident is currently assigned to this flat." });

    resident.flatId = undefined;
    await resident.save();

    res.json({
      msg: "Flat unassigned successfully.",
      resident: { id: resident._id, name: resident.name },
      flat: { id: flat._id, block: flat.block, flatNumber: flat.flatNumber }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
