const express = require("express");
const Flat = require("../models/Flat");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Create flat (admin)
router.post("/", auth, role("ADMIN"), async (req, res) => {
  const flat = await Flat.create({
    ...req.body,
    societyId: req.user.societyId
  });
  res.json(flat);
});

// Get flats
router.get("/", auth, async (req, res) => {
  const flats = await Flat.find({ societyId: req.user.societyId });
  res.json(flats);
});

module.exports = router;
