const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Society = require("../models/Society");
const ResidentApplication = require("../models/ResidentApplication");
const TokenBlacklist = require("../models/TokenBlacklist");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const { isValidEmail, isStrongPassword, isValidPhone, societyNameFilter } = require("../middleware/validate");
const { encrypt } = require("../utils/encrypt");

const router = express.Router();

// ─── Logout ──────────────────────────────────────────────────────────────────
router.post("/logout", auth, async (req, res) => {
  try {
    // req.token and req.user.exp are set by authMiddleware
    await TokenBlacklist.create({
      token: req.token,
      expiresAt: new Date(req.user.exp * 1000),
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
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ msg: "name must be between 2 and 100 characters." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Invalid email address." });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ msg: "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit." });
    }
    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({ msg: "Phone must be 7-15 digits." });
    }

    if (typeof societyName !== "string") {
      return res.status(400).json({ msg: "societyName must be a string." });
    }
    const society = await Society.findOne({ name: societyNameFilter(societyName) });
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
      societyId: req.user.societyId,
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
      isActive: false,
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
      societyId: req.user.societyId,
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
    if (typeof societyName !== "string" || societyName.trim().length < 3 || societyName.trim().length > 100) {
      return res.status(400).json({ msg: "societyName must be between 3 and 100 characters." });
    }
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ msg: "name must be between 2 and 100 characters." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Invalid email address." });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ msg: "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit." });
    }
    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({ msg: "Phone must be 7-15 digits." });
    }
    if (!razorpayKeyId || !razorpayKeySecret) {
      return res.status(400).json({ msg: "razorpayKeyId and razorpayKeySecret are required." });
    }
    if (typeof razorpayKeyId !== "string" || !razorpayKeyId.startsWith("rzp_")) {
      return res.status(400).json({ msg: "razorpayKeyId must start with 'rzp_'." });
    }

    // Prevent duplicate societies (case-insensitive) — check before hitting Razorpay API
    const existingSociety = await Society.findOne({ name: societyNameFilter(societyName) });
    if (existingSociety) {
      return res.status(409).json({ msg: `A society named "${societyName}" already exists.` });
    }

    // Note: Razorpay credentials are validated lazily on first payment attempt.
    // Format checks above (rzp_ prefix, non-empty secret) are sufficient at registration.
    const society = await Society.create({
      name: societyName,
      maintenanceRatePerSqFt: 10,
      razorpayKeyId,
      razorpayKeySecret: encrypt(razorpayKeySecret), // stored encrypted at rest
    });

    const hash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      societyId: society._id,
      name,
      email,
      phone,
      passwordHash: hash,
      role: "ADMIN",
      isActive: true,
    });

    // Never echo secrets back: no password hash, no (even encrypted) Razorpay secret.
    res.status(201).json({
      society: {
        _id: society._id,
        name: society.name,
        maintenanceRatePerSqFt: society.maintenanceRatePerSqFt,
        razorpayKeyId: society.razorpayKeyId,
        createdAt: society.createdAt,
      },
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ─── Login ────────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ msg: "email and password are required." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Invalid email address." });
    }

    // Emails are unique per society, not globally, so one email can map to
    // several accounts. Optionally narrow by societyName; otherwise pick the
    // single account whose password matches, and ask for the society if ambiguous.
    const { societyName } = req.body;
    const query = { email };
    if (societyName !== undefined) {
      if (typeof societyName !== "string") {
        return res.status(400).json({ msg: "societyName must be a string." });
      }
      const society = await Society.findOne({ name: societyNameFilter(societyName) }).select("_id");
      if (!society) return res.status(400).json({ msg: "Invalid credentials" });
      query.societyId = society._id;
    }

    const candidates = await User.find(query);
    const matches = [];
    for (const candidate of candidates) {
      if (await bcrypt.compare(password, candidate.passwordHash)) matches.push(candidate);
    }
    if (matches.length === 0) return res.status(400).json({ msg: "Invalid credentials" });
    if (matches.length > 1) {
      return res.status(409).json({ msg: "This email is registered in more than one society. Please provide societyName." });
    }
    const user = matches[0];

    const token = jwt.sign(
      { id: user._id, role: user.role, societyId: user.societyId },
      process.env.JWT_SECRET,
      // jwtid makes every token unique; without it two logins in the same second
      // produce identical tokens, so logging out one session kills the other.
      { expiresIn: "7d", jwtid: crypto.randomUUID() }
    );

    res.json({ token });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
