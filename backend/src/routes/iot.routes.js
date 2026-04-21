const express = require("express");
const router  = express.Router();
const iotService = require("../services/iot.service");
const { authenticate } = require("../middleware/auth.middleware");

// POST /api/iot/simulate   → generate a new IoT reading
router.post("/simulate", authenticate, iotService.simulateReading);

// GET  /api/iot/metrics/:patientWallet  → last N readings
router.get("/metrics/:patientWallet", authenticate, iotService.getMetrics);

// GET  /api/iot/latest/:patientWallet   → most recent reading
router.get("/latest/:patientWallet", authenticate, iotService.getLatestMetric);

module.exports = router;
