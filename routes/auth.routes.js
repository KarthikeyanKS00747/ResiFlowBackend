const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Society = require("../models/Society");
const ResidentApplication = require("../models/ResidentApplication");
const TokenBlacklist = require("../models/TokenBlacklist");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// ─── Logout (shared for ADMIN and RESIDENT) ─────────────────────────────────
// POST /resiflow/auth/logout
router.post("/logout", auth, async (req, res) => {
  try {
    // req.token and req.user.exp are set by authMiddleware
    await TokenBlacklist.create({
      token: req.token,
      expiresAt: new Date(req.user.exp * 1000) // JWT exp is in seconds
    });
    res.json({ msg: "Logged out successfully." });
  } catch (err) {
    if (err.code === 11000) {
      // Already blacklisted — treat as success
      return res.json({ msg: "Logged out successfully." });
    }
    console.error("logout error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Resident self-registration (goes into pending queue) ────────────────────
// POST /resiflow/auth/resident-apply
router.post("/resident-apply", async (req, res) => {
  try {
    const { societyName, name, email, phone, password } = req.body;
    if (!societyName || !name || !email || !password) {
      return res.status(400).json({ msg: "societyName, name, email and password are required." });
    }

    const society = await Society.findOne({ name: { $regex: new RegExp(`^${societyName.trim()}$`, "i") } });
    if (!society) return res.status(404).json({ msg: `Society "${societyName}" not found.` });

    const societyId = society._id;

    // Check an accepted user doesn't already exist for this email in this society
    const existing = await User.findOne({ societyId, email });
    if (existing) return res.status(409).json({ msg: "An account with this email already exists in this society." });

    const passwordHash = await bcrypt.hash(password, 10);

    const application = await ResidentApplication.create({
      societyId,
      name,
      email,
      phone,
      passwordHash
    });

    res.status(201).json({
      msg: "Application submitted. You will be notified once the admin reviews it (within 2 weeks).",
      applicationId: application._id,
      expiresAt: application.expiresAt
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ msg: "A pending application for this email already exists in this society." });
    }
    console.error("resident-apply error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Admin: list pending applications for their society ──────────────────────
// GET /resiflow/auth/applications
router.get("/applications", auth, role("ADMIN"), async (req, res) => {
  try {
    const applications = await ResidentApplication.find({
      societyId: req.user.societyId,
      status: "PENDING"
    }).select("-passwordHash").sort({ createdAt: -1 });

    res.json(applications);
  } catch (err) {
    console.error("list applications error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Admin: accept an application (creates resident User) ────────────────────
// POST /resiflow/auth/applications/:id/accept
router.post("/applications/:id/accept", auth, role("ADMIN"), async (req, res) => {
  try {
    const application = await ResidentApplication.findOne({
      _id: req.params.id,
      societyId: req.user.societyId
    });

    if (!application) return res.status(404).json({ msg: "Application not found." });
    if (application.status !== "PENDING") {
      return res.status(400).json({ msg: `Application is already ${application.status.toLowerCase()}.` });
    }

    // Check expiry explicitly (TTL cleanup may not have run yet)
    if (application.expiresAt && application.expiresAt < new Date()) {
      await ResidentApplication.findByIdAndDelete(application._id);
      return res.status(410).json({ msg: "Application has expired and has been removed." });
    }

    // Create the resident User — inactive until flat is assigned
    const user = await User.create({
      societyId: application.societyId,
      name: application.name,
      email: application.email,
      phone: application.phone,
      passwordHash: application.passwordHash,
      role: "RESIDENT",
      isActive: false
    });

    // Mark accepted and unset expiresAt so TTL won't delete this record
    application.status = "ACCEPTED";
    application.expiresAt = undefined;
    await application.save();

    res.json({ msg: "Application accepted. Resident account created. Assign a flat to activate the account.", userId: user._id });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ msg: "An account for this email already exists in this society." });
    }
    console.error("accept application error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Admin: reject an application ────────────────────────────────────────────
// POST /resiflow/auth/applications/:id/reject
router.post("/applications/:id/reject", auth, role("ADMIN"), async (req, res) => {
  try {
    const application = await ResidentApplication.findOne({
      _id: req.params.id,
      societyId: req.user.societyId
    });

    if (!application) return res.status(404).json({ msg: "Application not found." });
    if (application.status !== "PENDING") {
      return res.status(400).json({ msg: `Application is already ${application.status.toLowerCase()}.` });
    }

    // Unset expiresAt so TTL won't auto-delete the record (keep audit trail)
    application.status = "REJECTED";
    application.expiresAt = undefined;
    await application.save();

    res.json({ msg: "Application rejected." });
  } catch (err) {
    console.error("reject application error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Register society + admin ─────────────────────────────────────────────────
// POST /resiflow/auth/register-society
router.post("/register-society", async (req, res) => {
  try {
    const { societyName, email, password, name, phone, razorpayKeyId, razorpayKeySecret } = req.body;

    if (!societyName || !email || !password || !name) {
      return res.status(400).json({ msg: "societyName, name, email and password are required." });
    }

    if (!razorpayKeyId || !razorpayKeySecret) {
      return res.status(400).json({ msg: "razorpayKeyId and razorpayKeySecret are required." });
    }

    // Validate Razorpay credentials before creating society
    try {
      const Razorpay = require("razorpay");
      const testRazorpay = new Razorpay({
        key_id: razorpayKeyId,
        key_secret: razorpayKeySecret
      });

      // Test credentials by fetching payment methods (lightweight API call)
      await testRazorpay.paymentLink.all({ count: 1 });
    } catch (razorpayError) {
      return res.status(400).json({ msg: "Invalid Razorpay credentials. Please verify your Key ID and Key Secret from Razorpay dashboard." });
    }

    // Prevent duplicate societies (case-insensitive)
    const existingSociety = await Society.findOne({
      name: { $regex: new RegExp(`^${societyName.trim()}$`, "i") }
    });
    if (existingSociety) {
      return res.status(409).json({ msg: `A society named "${societyName}" already exists.` });
    }

    const society = await Society.create({
      name: societyName,
      maintenanceRatePerSqFt: 10,
      razorpayKeyId,
      razorpayKeySecret
    });

    const hash = await bcrypt.hash(password, 10);

    const admin = await User.create({
      societyId: society._id,
      name,
      email,
      phone,
      passwordHash: hash,
      role: "ADMIN",
      isActive: true
    });

    res.json({ society, admin });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return res.status(400).json({ msg: "Invalid credentials" });

    const ok = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!ok) return res.status(400).json({ msg: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role, societyId: user.societyId },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
