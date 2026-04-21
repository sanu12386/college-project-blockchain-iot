const mongoose = require("mongoose");

// ─── User Schema (off-chain metadata) ────────────────────────────────────────
const UserSchema = new mongoose.Schema({
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  role: {
    type: String,
    enum: ["patient", "doctor", "insurance", "pharmacy"],
    required: true
  },
  name: { type: String, required: true },
  email: { type: String },
  phone: { type: String },
  // Extra fields per role
  specialization: { type: String },       // doctor
  licenseNumber: { type: String },        // doctor
  hospitalName: { type: String },         // doctor
  insuranceCompany: { type: String },     // insurance
  pharmacyName: { type: String },         // pharmacy
  isActive: { type: Boolean, default: true },
  lastLogin: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

// ─── IoT Metrics Schema ───────────────────────────────────────────────────────
const IoTMetricSchema = new mongoose.Schema({
  patientWallet: { type: String, required: true, lowercase: true },
  heartRate: { type: Number },    // bpm
  bloodPressureSys: { type: Number },
  bloodPressureDia: { type: Number },
  oxygenLevel: { type: Number },  // SpO2 %
  temperature: { type: Number },  // °C
  glucose: { type: Number },      // mg/dL
  stepCount: { type: Number },
  timestamp: { type: Date, default: Date.now }
});

// ─── Audit Log Schema ────────────────────────────────────────────────────────
const AuditLogSchema = new mongoose.Schema({
  action: { type: String, required: true },
  performedBy: { type: String },         // wallet address
  targetUser: { type: String },          // wallet address
  details: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  timestamp: { type: Date, default: Date.now }
});

// ─── File Upload Record (off-chain tracking) ──────────────────────────────────
const FileUploadSchema = new mongoose.Schema({
  patientWallet: { type: String, required: true, lowercase: true },
  uploadedBy: { type: String, required: true, lowercase: true },
  ipfsCID: { type: String, required: true },
  fileName: { type: String },
  fileType: { type: String },
  fileSize: { type: Number },
  recordType: { type: String },
  description: { type: String },
  isEncrypted: { type: Boolean, default: true },
  blockchainTxHash: { type: String },  // on-chain tx hash
  blockchainRecordId: { type: Number },
  createdAt: { type: Date, default: Date.now }
});

const User      = mongoose.model("User",      UserSchema);
const IoTMetric = mongoose.model("IoTMetric", IoTMetricSchema);
const AuditLog  = mongoose.model("AuditLog",  AuditLogSchema);
const FileUpload = mongoose.model("FileUpload", FileUploadSchema);

module.exports = { User, IoTMetric, AuditLog, FileUpload };
