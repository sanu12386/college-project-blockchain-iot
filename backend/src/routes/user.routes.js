const express = require("express");
const router = express.Router();
const { User } = require("../models");
const { authenticate } = require("../middleware/auth.middleware");

// GET /api/users/doctors → list all doctors
router.get("/doctors", authenticate, async (_req, res) => {
  try {
    const doctors = await User.find({ role: "doctor" }).select("-__v");
    res.json(doctors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/patients → list all patients
router.get("/patients", authenticate, async (_req, res) => {
  try {
    const patients = await User.find({ role: "patient" }).select("-__v");
    res.json(patients);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:wallet → get user by wallet
router.get("/:wallet", authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ walletAddress: req.params.wallet.toLowerCase() });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
