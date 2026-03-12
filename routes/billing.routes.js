const express = require("express");
const MaintenanceBill = require("../models/MaintenanceBill");
const Flat = require("../models/Flat");
const User = require("../models/User");
const Society = require("../models/Society");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Generate bills manually (admin trigger)
// POST /resiflow/billing/generate  { month, year }
router.post("/generate", auth, role("ADMIN"), async (req, res) => {
  try {
    const { month, year } = req.body;
    if (month === undefined || year === undefined) {
      return res.status(400).json({ msg: "month and year are required." });
    }

    const society = await Society.findById(req.user.societyId);
    if (!society) return res.status(404).json({ error: "Society not found" });

    // Only bill occupied flats (flats that have a resident assigned)
    const occupiedResidents = await User.find({
      societyId: req.user.societyId,
      role: "RESIDENT",
      isActive: true,
      flatId: { $exists: true, $ne: null }
    }).select("flatId");

    const occupiedFlatIds = occupiedResidents.map(r => r.flatId);

    const flats = await Flat.find({
      _id: { $in: occupiedFlatIds },
      societyId: req.user.societyId
    });

    const rate = society.maintenanceRatePerSqFt || 10;
    const bills = [];
    const skipped = [];

    for (const flat of flats) {
      // Skip flats with no area set
      if (!flat.areaSqFt || flat.areaSqFt <= 0) {
        skipped.push({ flatId: flat._id, block: flat.block, flatNumber: flat.flatNumber, reason: "No areaSqFt set" });
        continue;
      }

      // Skip if bill already exists for this flat/month/year
      const exists = await MaintenanceBill.findOne({ flatId: flat._id, month, year });
      if (exists) {
        skipped.push({ flatId: flat._id, block: flat.block, flatNumber: flat.flatNumber, reason: "Bill already exists" });
        continue;
      }

      const amount = flat.areaSqFt * rate;

      const bill = await MaintenanceBill.create({
        societyId: req.user.societyId,
        flatId: flat._id,
        month,
        year,
        amount,
        dueDate: new Date(year, month - 1, 10) // month is 1-based from user, Date() is 0-based
      });

      bills.push(bill);
    }

    res.json({
      msg: `${bills.length} bill(s) generated.${skipped.length ? ` ${skipped.length} skipped.` : ""}`,
      bills,
      skipped
    });
  } catch (error) {
    console.error("Bill generation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get my bills (resident only — bills for their assigned flat)
// GET /resiflow/billing/my
router.get("/my", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("flatId");
    if (!user || !user.flatId) {
      return res.json([]); // no flat = no bills
    }

    const bills = await MaintenanceBill.find({
      societyId: req.user.societyId,
      flatId: user.flatId
    }).populate("flatId", "block flatNumber areaSqFt").sort({ year: -1, month: -1 });

    res.json(bills);
  } catch (error) {
    console.error("Get my bills error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get all bills for the society (admin)
// GET /resiflow/billing/all
router.get("/all", auth, role("ADMIN"), async (req, res) => {
  try {
    const bills = await MaintenanceBill.find({
      societyId: req.user.societyId
    }).populate("flatId", "block flatNumber areaSqFt").sort({ year: -1, month: -1 });

    res.json(bills);
  } catch (error) {
    console.error("Get all bills error:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
