require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const cron = require("node-cron");

// Import routes
const authRoutes      = require("./routes/auth.routes");
const uploadRoutes    = require("./routes/upload.routes");
const recordRoutes    = require("./routes/records.routes");
const userRoutes      = require("./routes/user.routes");
const iotRoutes       = require("./routes/iot.routes");
const auditRoutes     = require("./routes/audit.routes");

// IoT simulator
const { simulateIoT } = require("./services/iot.service");

const app = express();

// ─── Middleware ──────────────────────────────────────────────────────────────

app.use(cors({
  origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
  credentials: true
}));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use("/api/auth",    authRoutes);
app.use("/api/upload",  uploadRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/users",   userRoutes);
app.use("/api/iot",     iotRoutes);
app.use("/api/audit",   auditRoutes);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("❌ Error:", err.message);
  res.status(err.status || 500).json({ error: err.message || "Internal Server Error" });
});

// ─── Database ────────────────────────────────────────────────────────────────

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ MongoDB error:", err));

// ─── IoT Simulation (every 30 seconds) ───────────────────────────────────────

cron.schedule("*/30 * * * * *", () => {
  simulateIoT();
});

// ─── Start Server ─────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🏥 Healthcare DApp Backend`);
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📡 IoT simulation active (every 30s)\n`);
});

module.exports = app;
