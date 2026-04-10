const express = require("express");
const Facility = require("../models/Facility");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const { isValidObjectId } = require("../middleware/validate");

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

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ msg: "name is required and must be at least 2 characters." });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ msg: "name must be at most 100 characters." });
    }
    if (capacity !== undefined && capacity !== null) {
      if (!Number.isInteger(capacity) || capacity <= 0) {
        return res.status(400).json({ msg: "capacity must be a positive integer." });
      }
    }
    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ msg: "isActive must be a boolean." });
    }

    const facility = await Facility.create({
      societyId: req.user.societyId,
      name: name.trim(),
      capacity: capacity ?? null,
      isActive: isActive ?? true,
    });
    res.status(201).json(facility);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /resiflow/facilities/:id
router.put("/:id", auth, role("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ msg: "Invalid facility ID." });

    const { name, capacity, isActive } = req.body;

    if (name !== undefined && (typeof name !== "string" || name.trim().length < 2)) {
      return res.status(400).json({ msg: "name must be at least 2 characters." });
    }
    if (capacity !== undefined && capacity !== null) {
      if (!Number.isInteger(capacity) || capacity <= 0) {
        return res.status(400).json({ msg: "capacity must be a positive integer." });
      }
    }
    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ msg: "isActive must be a boolean." });
    }

    const facility = await Facility.findOne({ _id: id, societyId: req.user.societyId });
    if (!facility) return res.status(404).json({ msg: "Facility not found." });

    if (name !== undefined) facility.name = name.trim();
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
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ msg: "Invalid facility ID." });

    const facility = await Facility.findOne({ _id: id, societyId: req.user.societyId });
    if (!facility) return res.status(404).json({ msg: "Facility not found." });

    await facility.deleteOne();
    res.json({ msg: "Facility deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
