const express = require("express");
const Facility = require("../models/Facility");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/", auth, role("ADMIN"), async (req, res) => {
  const f = await Facility.create({
    ...req.body,
    societyId: req.user.societyId
  });
  res.json(f);
});

router.get("/", auth, async (req, res) => {
  const facilities = await Facility.find({
    societyId: req.user.societyId
  });
  res.json(facilities);
});

module.exports = router;
