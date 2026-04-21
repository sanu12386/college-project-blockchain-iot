const express = require("express");
const router  = express.Router();
const { AuditLog } = require("../models");
const { authenticate, authorize } = require("../middleware/auth.middleware");

// GET /api/audit?limit=50&wallet=0x...
router.get("/", authenticate, async (req, res) => {
  try {
    const limit  = parseInt(req.query.limit)  || 50;
    const filter = {};
    if (req.query.wallet) filter.performedBy = req.query.wallet.toLowerCase();
    const logs = await AuditLog.find(filter).sort({ timestamp: -1 }).limit(limit);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/audit/user/:wallet
router.get("/user/:wallet", authenticate, async (req, res) => {
  try {
    const logs = await AuditLog.find({
      $or: [
        { performedBy: req.params.wallet.toLowerCase() },
        { targetUser:  req.params.wallet.toLowerCase() }
      ]
    }).sort({ timestamp: -1 }).limit(100);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
