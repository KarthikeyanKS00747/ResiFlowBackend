const express = require("express");
const Booking = require("../models/Booking");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// GET /resiflow/bookings — admin sees all, resident sees own
router.get("/", auth, async (req, res) => {
  try {
    const query = { societyId: req.user.societyId };
    if (req.user.role === "RESIDENT") query.userId = req.user.id;

    const bookings = await Booking.find(query)
      .populate("facilityId", "name capacity")
      .populate("userId", "name email")
      .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /resiflow/bookings
router.post("/", auth, async (req, res) => {
  const exists = await Booking.findOne({
    facilityId: req.body.facilityId,
    date: req.body.date,
    startTime: req.body.startTime,
    status: "APPROVED"
  });

  if (exists) return res.status(400).json({ msg: "Slot taken" });

  const booking = await Booking.create({
    ...req.body,
    societyId: req.user.societyId,
    userId: req.user.id
  });

  res.json(booking);
});

// PATCH /resiflow/bookings/:id/approve
router.patch("/:id/approve", auth, role("ADMIN"), async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, societyId: req.user.societyId });
    if (!booking) return res.status(404).json({ msg: "Booking not found." });
    if (booking.status !== "PENDING") return res.status(400).json({ msg: `Booking is already ${booking.status.toLowerCase()}.` });
    booking.status = "APPROVED";
    await booking.save();
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /resiflow/bookings/:id/reject
router.patch("/:id/reject", auth, role("ADMIN"), async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, societyId: req.user.societyId });
    if (!booking) return res.status(404).json({ msg: "Booking not found." });
    if (booking.status !== "PENDING") return res.status(400).json({ msg: `Booking is already ${booking.status.toLowerCase()}.` });
    booking.status = "REJECTED";
    await booking.save();
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
