const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const authenticate = require("../middleware/authMiddleware");
const { isValidEmail, isStrongPassword, isValidPhone } = require("../middleware/validate");

const router = express.Router();

// GET /resiflow/profile
router.get("/", authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate("societyId", "name")
      .populate("flatId", "block flatNumber")
      .select("-passwordHash");

    if (!user) return res.status(404).json({ error: "User not found" });

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      role: user.role,
      society: user.societyId ? user.societyId.name : null,
      flat: user.flatId ? `${user.flatId.block}-${user.flatId.flatNumber}` : null,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /resiflow/profile
router.put("/", authenticate, async (req, res) => {
  try {
    const { name, phone, email, currentPassword, newPassword } = req.body;

    // Validate optional fields if provided
    if (email !== undefined && email !== null && email !== "") {
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "Invalid email address." });
      }
    }
    if (phone !== undefined && phone !== null && phone !== "") {
      if (!isValidPhone(phone)) {
        return res.status(400).json({ error: "Phone must be 7-15 digits." });
      }
    }
    if (newPassword !== undefined && newPassword !== null && newPassword !== "") {
      if (!currentPassword) {
        return res.status(400).json({ error: "currentPassword is required when setting a new password." });
      }
      if (!isStrongPassword(newPassword)) {
        return res.status(400).json({ error: "New password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit." });
      }
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (email) user.email = email;

    if (currentPassword && newPassword) {
      const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isValid) return res.status(400).json({ error: "Current password is incorrect" });
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();

    const updatedUser = await User.findById(user._id)
      .populate("societyId", "name")
      .populate("flatId", "block flatNumber")
      .select("-passwordHash");

    res.json({
      message: "Profile updated successfully",
      profile: {
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone || null,
        role: updatedUser.role,
        society: updatedUser.societyId ? updatedUser.societyId.name : null,
        flat: updatedUser.flatId ? `${updatedUser.flatId.block}-${updatedUser.flatId.flatNumber}` : null,
        isActive: updatedUser.isActive,
      },
    });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
