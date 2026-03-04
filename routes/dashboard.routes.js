const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const MaintenanceBill = require("../models/MaintenanceBill");
const Complaint = require("../models/Complaint");
const Booking = require("../models/Booking");
const Announcement = require("../models/Announcement");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

// Get dashboard data
router.get("/", authenticate, async (req, res) => {
  try {
    const societyId = new mongoose.Types.ObjectId(req.user.societyId);

    // Total Residents (active users in society)
    const totalResidents = await User.countDocuments({ 
      societyId, 
      isActive: true 
    });

    // Maintenance Due (sum of unpaid bills)
    const maintenanceDue = await MaintenanceBill.aggregate([
      { 
        $match: { 
          societyId, 
          status: "UNPAID" 
        } 
      },
      { 
        $group: { 
          _id: null, 
          total: { $sum: "$amount" } 
        } 
      }
    ]);

    // Open Complaints (complaints with OPEN status)
    const openComplaints = await Complaint.countDocuments({ 
      societyId, 
      status: "OPEN" 
    });

    // Facility Bookings (bookings scheduled for today)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const facilityBookings = await Booking.countDocuments({
      societyId,
      date: { $gte: today, $lt: tomorrow },
      status: { $in: ["PENDING", "APPROVED"] }
    });

    // Recent Announcements (last 3)
    const recentAnnouncements = await Announcement.find({ societyId })
      .sort({ createdAt: -1 })
      .limit(3)
      .select("title message createdAt");

    // Recent Complaints (last 3)
    const recentComplaints = await Complaint.find({ societyId })
      .sort({ createdAt: -1 })
      .limit(3)
      .populate("flatId", "block flatNumber")
      .select("description category status createdAt flatId");

    res.json({
      stats: {
        totalResidents,
        maintenanceDue: maintenanceDue.length > 0 ? maintenanceDue[0].total : 0,
        openComplaints,
        facilityBookings
      },
      recentAnnouncements,
      recentComplaints
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
