const express = require("express");
const MaintenanceBill = require("../models/MaintenanceBill");
const Flat = require("../models/Flat");
const Society = require("../models/Society");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Generate bills manually (admin trigger)
router.post("/generate", auth, role("ADMIN"), async (req, res) => {
  try {
    const { month, year } = req.body;

    const flats = await Flat.find({ societyId: req.user.societyId });
    const society = await Society.findById(req.user.societyId);

    if (!society) {
      return res.status(404).json({ error: 'Society not found' });
    }

    const bills = [];

    for (let flat of flats) {
      const amount = flat.areaSqFt * (society.maintenanceRatePerSqFt || 10);

    const bill = await MaintenanceBill.create({
      societyId: req.user.societyId,
      flatId: flat._id,
      month,
      year,
      amount,
      dueDate: new Date(year, month, 10)
    });

    bills.push(bill);
  }

  res.json(bills);
  } catch (error) {
    console.error('Bill generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get my bills
router.get("/my", auth, async (req, res) => {
  try {
    const bills = await MaintenanceBill.find({
      societyId: req.user.societyId
    });
    res.json(bills);
  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
