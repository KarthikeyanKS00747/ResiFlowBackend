const express = require("express");
const Booking = require("../models/Booking");
const auth = require("../middleware/authMiddleware");

const router = express.Router();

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

router.patch("/:id/approve", auth, async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  booking.status = "APPROVED";
  await booking.save();
  res.json(booking);
});

module.exports = router;
