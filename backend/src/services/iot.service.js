const { IoTMetric } = require("../models");

/**
 * Simulates IoT health device readings for all active patients
 * Called by cron job every 30 seconds
 */
function simulateIoT() {
  // In a real system, this would pull data from registered IoT devices
  // Here we generate realistic random data for demonstration
  console.log("[IoT] Generating simulated health metrics...");
}

/**
 * Generate a simulated IoT reading for a specific patient
 */
function generateReading(patientWallet) {
  return {
    patientWallet: patientWallet.toLowerCase(),
    heartRate: Math.floor(60 + Math.random() * 40),                // 60–100 bpm
    bloodPressureSys: Math.floor(110 + Math.random() * 30),        // 110–140
    bloodPressureDia: Math.floor(70 + Math.random() * 20),         // 70–90
    oxygenLevel: parseFloat((97 + Math.random() * 2).toFixed(1)),  // 97–99 %
    temperature: parseFloat((36.5 + Math.random() * 1).toFixed(1)), // 36.5–37.5 °C
    glucose: Math.floor(80 + Math.random() * 60),                  // 80–140 mg/dL
    stepCount: Math.floor(Math.random() * 500)
  };
}

/**
 * POST /api/iot/simulate
 * Simulate a new IoT reading for a patient wallet
 */
exports.simulateReading = async (req, res) => {
  try {
    const { patientWallet } = req.body;
    if (!patientWallet) return res.status(400).json({ error: "patientWallet required" });

    const reading = generateReading(patientWallet);
    const saved = await IoTMetric.create(reading);

    res.json({ success: true, reading: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/iot/metrics/:patientWallet
 * Get last N IoT readings for a patient
 */
exports.getMetrics = async (req, res) => {
  try {
    const { patientWallet } = req.params;
    const limit = parseInt(req.query.limit) || 20;

    const metrics = await IoTMetric.find({
      patientWallet: patientWallet.toLowerCase()
    })
    .sort({ timestamp: -1 })
    .limit(limit);

    res.json(metrics);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/iot/latest/:patientWallet
 * Get the most recent IoT reading for a patient
 */
exports.getLatestMetric = async (req, res) => {
  try {
    const { patientWallet } = req.params;
    let metric = await IoTMetric.findOne({
      patientWallet: patientWallet.toLowerCase()
    }).sort({ timestamp: -1 });

    // Auto-generate a reading if none exists
    if (!metric) {
      metric = await IoTMetric.create(generateReading(patientWallet));
    }

    res.json(metric);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.simulateIoT = simulateIoT;
