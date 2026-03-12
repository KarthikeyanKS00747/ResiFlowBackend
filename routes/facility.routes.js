const express = require("express");
const Facility = require("../models/Facility");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// GET /resiflow/facilities
router.get("/", auth, async (req, res) => {
  try {
    const facilities = await Facility.find({ societyId: req.user.societyId });
    res.json(facilities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /resiflow/facilities
router.post("/", auth, role("ADMIN"), async (req, res) => {
  try {
    const { name, capacity, isActive } = req.body;
    if (!name) return res.status(400).json({ msg: "name is required." });
    const facility = await Facility.create({
      societyId: req.user.societyId,
      name,
      capacity: capacity ?? null,
      isActive: isActive ?? true
    });
    res.status(201).json(facility);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /resiflow/facilities/:id
router.put("/:id", auth, role("ADMIN"), async (req, res) => {
  try {
    const facility = await Facility.findOne({ _id: req.params.id, societyId: req.user.societyId });
    if (!facility) return res.status(404).json({ msg: "Facility not found." });

    const { name, capacity, isActive } = req.body;
    if (name !== undefined) facility.name = name;
    if (capacity !== undefined) facility.capacity = capacity;
    if (isActive !== undefined) facility.isActive = isActive;

    await facility.save();
    res.json(facility);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /resiflow/facilities/:id
router.delete("/:id", auth, role("ADMIN"), async (req, res) => {
  try {
    const facility = await Facility.findOne({ _id: req.params.id, societyId: req.user.societyId });
    if (!facility) return res.status(404).json({ msg: "Facility not found." });
    await facility.deleteOne();
    res.json({ msg: "Facility deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
