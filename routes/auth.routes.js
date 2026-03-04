const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Society = require("../models/Society");

const router = express.Router();

// Register society + admin
router.post("/register-society", async (req, res) => {
  try {
    const { societyName, email, password, name, phone } = req.body;

    const society = await Society.create({ 
      name: societyName,
      maintenanceRatePerSqFt: 10
    });

    const hash = await bcrypt.hash(password, 10);

    const admin = await User.create({
      societyId: society._id,
      name,
      email,
      phone,
      passwordHash: hash,
      role: "ADMIN"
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
      process.env.JWT_SECRET
    );

    res.json({ token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
