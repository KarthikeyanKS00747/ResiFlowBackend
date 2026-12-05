const express = require("express");
const Booking = require("../models/Booking");
const Facility = require("../models/Facility");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const { isValidObjectId, isValidTime } = require("../middleware/validate");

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
  try {
    const { facilityId, date, startTime, endTime } = req.body;

    // Required field checks
    if (!facilityId || !date || !startTime || !endTime) {
      return res.status(400).json({ msg: "facilityId, date, startTime and endTime are required." });
    }
    if (!isValidObjectId(facilityId)) {
      return res.status(400).json({ msg: "Invalid facilityId." });
    }
    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return res.status(400).json({ msg: "startTime and endTime must be in HH:MM format (e.g. 09:00)." });
    }
    if (startTime >= endTime) {
      return res.status(400).json({ msg: "endTime must be after startTime." });
    }

    // Date: reject if in the past (compare at day granularity)
    const bookingDate = new Date(date);
    if (isNaN(bookingDate.getTime())) {
      return res.status(400).json({ msg: "Invalid date. Use YYYY-MM-DD format." });
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (bookingDate < today) {
      return res.status(400).json({ msg: "Booking date cannot be in the past." });
    }

    // Capacity check — count approved bookings for this slot
    // Tenant isolation: only facilities belonging to the caller's society
    const facility = await Facility.findOne({ _id: facilityId, societyId: req.user.societyId });
    if (!facility) return res.status(404).json({ msg: "Facility not found." });
    if (facility.isActive === false) return res.status(400).json({ msg: "Facility is not currently available." });

    if (facility.capacity && facility.capacity > 0) {
      const nextDay = new Date(bookingDate);
      nextDay.setDate(nextDay.getDate() + 1);

      const approvedCount = await Booking.countDocuments({
        facilityId,
        date: { $gte: bookingDate, $lt: nextDay },
        startTime,
        status: "APPROVED",
      });

      if (approvedCount >= facility.capacity) {
        return res.status(400).json({ msg: "Slot is full for this time. No capacity remaining." });
      }
    }

    const booking = await Booking.create({
      facilityId,
      date: bookingDate,
      startTime,
      endTime,
      societyId: req.user.societyId,
      userId: req.user.id,
    });

    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /resiflow/bookings/:id/approve
router.patch("/:id/approve", auth, role("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ msg: "Invalid booking ID." });

    const booking = await Booking.findOne({ _id: id, societyId: req.user.societyId });
    if (!booking) return res.status(404).json({ msg: "Booking not found." });
    if (booking.status !== "PENDING") {
      return res.status(400).json({ msg: `Booking is already ${booking.status.toLowerCase()}.` });
    }

    // Re-check capacity before approving
    const facility = await Facility.findOne({ _id: booking.facilityId, societyId: req.user.societyId });
    if (facility && facility.capacity && facility.capacity > 0) {
      const bookingDate = new Date(booking.date);
      const nextDay = new Date(bookingDate);
      nextDay.setDate(nextDay.getDate() + 1);

      const approvedCount = await Booking.countDocuments({
        facilityId: booking.facilityId,
        date: { $gte: bookingDate, $lt: nextDay },
        startTime: booking.startTime,
        status: "APPROVED",
      });

      if (approvedCount >= facility.capacity) {
        return res.status(409).json({ msg: "Cannot approve: slot is already at full capacity." });
      }
    }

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
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ msg: "Invalid booking ID." });

    const booking = await Booking.findOne({ _id: id, societyId: req.user.societyId });
    if (!booking) return res.status(404).json({ msg: "Booking not found." });
    if (booking.status !== "PENDING") {
      return res.status(400).json({ msg: `Booking is already ${booking.status.toLowerCase()}.` });
    }

    booking.status = "REJECTED";
    await booking.save();
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
