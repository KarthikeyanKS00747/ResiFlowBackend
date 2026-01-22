const express = require("express");
const Announcement = require("../models/Announcement");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/", auth, role("ADMIN"), async (req, res) => {
  const a = await Announcement.create({
    ...req.body,
    societyId: req.user.societyId
  });
  res.json(a);
});

router.get("/", auth, async (req, res) => {
  const list = await Announcement.find({
    societyId: req.user.societyId
  });
  res.json(list);
});

module.exports = router;
