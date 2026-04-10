const express = require("express");
const Flat = require("../models/Flat");
const User = require("../models/User");
const Society = require("../models/Society");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const { isValidObjectId, OCCUPANCY_TYPES } = require("../middleware/validate");

const router = express.Router();

// POST /resiflow/flats — create flat (admin)
router.post("/", auth, role("ADMIN"), async (req, res) => {
  try {
    const { block, flatNumber, areaSqFt, occupancyType } = req.body;

    if (!block || typeof block !== "string" || block.trim().length === 0) {
      return res.status(400).json({ msg: "block is required." });
    }
    if (block.trim().length > 10) {
      return res.status(400).json({ msg: "block must be at most 10 characters." });
    }
    if (!flatNumber || typeof flatNumber !== "string" || flatNumber.trim().length === 0) {
      return res.status(400).json({ msg: "flatNumber is required." });
    }
    if (flatNumber.trim().length > 10) {
      return res.status(400).json({ msg: "flatNumber must be at most 10 characters." });
    }
    if (areaSqFt !== undefined && areaSqFt !== null) {
      if (typeof areaSqFt !== "number" || areaSqFt <= 0) {
        return res.status(400).json({ msg: "areaSqFt must be a positive number." });
      }
    }
    if (occupancyType !== undefined && occupancyType !== null && occupancyType !== "") {
      if (!OCCUPANCY_TYPES.includes(occupancyType)) {
        return res.status(400).json({ msg: `occupancyType must be one of: ${OCCUPANCY_TYPES.join(", ")}.` });
      }
    }

    // Check for duplicate block + flatNumber within the same society
    const duplicate = await Flat.findOne({
      societyId: req.user.societyId,
      block: block.trim(),
      flatNumber: flatNumber.trim(),
    });
    if (duplicate) {
      return res.status(409).json({ msg: `Flat ${block.trim()}-${flatNumber.trim()} already exists in this society.` });
    }

    const flat = await Flat.create({ ...req.body, societyId: req.user.societyId });
    res.json(flat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /resiflow/flats
router.get("/", auth, async (req, res) => {
  try {
    const flats = await Flat.find({ societyId: req.user.societyId });
    const society = await Society.findById(req.user.societyId).select("name");
    const societyName = society ? society.name : null;
    const residents = await User.find({
      societyId: req.user.societyId,
      role: "RESIDENT",
      flatId: { $in: flats.map((f) => f._id) },
    }).select("name email phone flatId");

    const occupantMap = {};
    for (const r of residents) {
      occupantMap[r.flatId.toString()] = { id: r._id, name: r.name, email: r.email, phone: r.phone || null };
    }

    const result = flats.map((f) => ({
      ...f.toObject(),
      societyName,
      occupant: occupantMap[f._id.toString()] || null,
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /resiflow/flats/residents (admin)
router.get("/residents", auth, role("ADMIN"), async (req, res) => {
  try {
    const { status, search } = req.query;
    const userQuery = { societyId: req.user.societyId, role: "RESIDENT" };
    if (status === "active")   userQuery.isActive = true;
    if (status === "inactive") userQuery.isActive = false;

    const residents = await User.find(userQuery)
      .populate("flatId", "block flatNumber areaSqFt occupancyType")
      .select("-passwordHash")
      .sort({ createdAt: -1 });

    let result = residents;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      result = residents.filter((r) => {
        const flatStr = r.flatId ? `${r.flatId.block}-${r.flatId.flatNumber}`.toLowerCase() : "";
        return (
          r.name?.toLowerCase().includes(q) ||
          r.email?.toLowerCase().includes(q) ||
          r.phone?.toLowerCase().includes(q) ||
          flatStr.includes(q)
        );
      });
    }

    res.json(result.map((r) => ({
      id: r._id,
      name: r.name,
      email: r.email,
      phone: r.phone || null,
      isActive: r.isActive,
      flat: r.flatId
        ? { id: r.flatId._id, label: `${r.flatId.block}-${r.flatId.flatNumber}`, block: r.flatId.block, flatNumber: r.flatId.flatNumber, areaSqFt: r.flatId.areaSqFt || null, occupancyType: r.flatId.occupancyType || null }
        : null,
      createdAt: r.createdAt,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /resiflow/flats/unassigned-residents (admin)
router.get("/unassigned-residents", auth, role("ADMIN"), async (req, res) => {
  try {
    const residents = await User.find({
      societyId: req.user.societyId,
      role: "RESIDENT",
      $or: [{ flatId: null }, { flatId: { $exists: false } }],
    }).select("name email phone createdAt");
    res.json(residents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /resiflow/flats/:flatId/assign (admin)
router.patch("/:flatId/assign", auth, role("ADMIN"), async (req, res) => {
  try {
    const { flatId } = req.params;
    const { userId } = req.body;

    if (!isValidObjectId(flatId)) return res.status(400).json({ msg: "Invalid flat ID." });
    if (!userId) return res.status(400).json({ msg: "userId is required." });
    if (!isValidObjectId(userId)) return res.status(400).json({ msg: "Invalid userId." });

    const flat = await Flat.findOne({ _id: flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    const resident = await User.findOne({ _id: userId, societyId: req.user.societyId, role: "RESIDENT" });
    if (!resident) return res.status(404).json({ msg: "Resident not found in this society." });

    const currentOccupant = await User.findOne({ flatId: flat._id, _id: { $ne: userId } }).select("name email");
    if (currentOccupant) {
      return res.status(409).json({ msg: `Flat is already assigned to ${currentOccupant.name} (${currentOccupant.email}). Unassign them first.` });
    }

    const previousFlatId = resident.flatId || null;
    resident.flatId = flat._id;
    resident.isActive = true;
    await resident.save();

    res.json({
      msg: `Flat assigned and account activated for ${resident.name}.`,
      resident: { id: resident._id, name: resident.name },
      flat: { id: flat._id, block: flat.block, flatNumber: flat.flatNumber },
      previousFlatId,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /resiflow/flats/:flatId/unassign (admin)
router.patch("/:flatId/unassign", auth, role("ADMIN"), async (req, res) => {
  try {
    const { flatId } = req.params;
    if (!isValidObjectId(flatId)) return res.status(400).json({ msg: "Invalid flat ID." });

    const flat = await Flat.findOne({ _id: flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    const resident = await User.findOne({ flatId: flat._id });
    if (!resident) return res.status(404).json({ msg: "No resident is currently assigned to this flat." });

    resident.flatId = undefined;
    resident.isActive = false;
    await resident.save();

    res.json({
      msg: `${resident.name} unassigned from flat and account deactivated.`,
      resident: { id: resident._id, name: resident.name },
      flat: { id: flat._id, block: flat.block, flatNumber: flat.flatNumber },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /resiflow/flats/:flatId (admin)
router.put("/:flatId", auth, role("ADMIN"), async (req, res) => {
  try {
    const { flatId } = req.params;
    if (!isValidObjectId(flatId)) return res.status(400).json({ msg: "Invalid flat ID." });

    const { block, flatNumber, areaSqFt, area, occupancyType } = req.body;

    const incomingArea = areaSqFt ?? area;
    if (incomingArea !== undefined && incomingArea !== null) {
      if (typeof incomingArea !== "number" || incomingArea <= 0) {
        return res.status(400).json({ msg: "areaSqFt must be a positive number." });
      }
    }
    if (occupancyType !== undefined && occupancyType !== null && occupancyType !== "") {
      if (!OCCUPANCY_TYPES.includes(occupancyType)) {
        return res.status(400).json({ msg: `occupancyType must be one of: ${OCCUPANCY_TYPES.join(", ")}.` });
      }
    }

    const flat = await Flat.findOne({ _id: flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    // Check for duplicate block+flatNumber if either is being changed (exclude self)
    const newBlock      = block      !== undefined ? block.trim()      : flat.block;
    const newFlatNumber = flatNumber !== undefined ? flatNumber.trim() : flat.flatNumber;
    if (block !== undefined || flatNumber !== undefined) {
      const duplicate = await Flat.findOne({
        societyId: req.user.societyId,
        block: newBlock,
        flatNumber: newFlatNumber,
        _id: { $ne: flatId },
      });
      if (duplicate) {
        return res.status(409).json({ msg: `Flat ${newBlock}-${newFlatNumber} already exists in this society.` });
      }
    }

    if (block !== undefined) flat.block = newBlock;
    if (flatNumber !== undefined) flat.flatNumber = newFlatNumber;
    if (occupancyType !== undefined) flat.occupancyType = occupancyType;
    if (incomingArea !== undefined) flat.areaSqFt = incomingArea;

    await flat.save();
    res.json(flat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /resiflow/flats/:flatId (admin)
router.delete("/:flatId", auth, role("ADMIN"), async (req, res) => {
  try {
    const { flatId } = req.params;
    if (!isValidObjectId(flatId)) return res.status(400).json({ msg: "Invalid flat ID." });

    const flat = await Flat.findOne({ _id: flatId, societyId: req.user.societyId });
    if (!flat) return res.status(404).json({ msg: "Flat not found." });

    const occupant = await User.findOne({ flatId: flat._id }).select("name email");
    if (occupant) {
      return res.status(409).json({ msg: `Cannot delete: ${occupant.name} (${occupant.email}) is currently assigned to this flat. Unassign them first.` });
    }

    await flat.deleteOne();
    res.json({ msg: "Flat deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
