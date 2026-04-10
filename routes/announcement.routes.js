const express = require("express");
const Announcement = require("../models/Announcement");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// POST /resiflow/announcements
router.post("/", auth, role("ADMIN"), async (req, res) => {
  try {
    const { title, message, expiryDate } = req.body;

    if (!title || typeof title !== "string" || title.trim().length < 3) {
      return res.status(400).json({ msg: "title is required and must be at least 3 characters." });
    }
    if (title.trim().length > 200) {
      return res.status(400).json({ msg: "title must be at most 200 characters." });
    }
    if (!message || typeof message !== "string" || message.trim().length < 5) {
      return res.status(400).json({ msg: "message is required and must be at least 5 characters." });
    }
    if (expiryDate !== undefined && expiryDate !== null && expiryDate !== "") {
      const expiry = new Date(expiryDate);
      if (isNaN(expiry.getTime())) {
        return res.status(400).json({ msg: "expiryDate is not a valid date." });
      }
      if (expiry <= new Date()) {
        return res.status(400).json({ msg: "expiryDate must be a future date." });
      }
    }

    const a = await Announcement.create({ ...req.body, societyId: req.user.societyId });
    res.json(a);
  } catch (err) {
    console.error("create announcement error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /resiflow/announcements
router.get("/", auth, async (req, res) => {
  try {
    const list = await Announcement.find({ societyId: req.user.societyId });
    res.json(list);
  } catch (err) {
    console.error("list announcements error:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
