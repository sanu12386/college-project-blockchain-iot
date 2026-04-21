const express = require("express");
const router = express.Router();
const { FileUpload } = require("../models");
const { authenticate } = require("../middleware/auth.middleware");

// GET /api/records/:patientWallet
// Returns all file upload records for a patient
router.get("/:patientWallet", authenticate, async (req, res) => {
  try {
    const { patientWallet } = req.params;
    const records = await FileUpload.find({
      patientWallet: patientWallet.toLowerCase()
    }).sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
