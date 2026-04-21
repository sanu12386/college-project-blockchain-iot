const axios = require("axios");
const FormData = require("form-data");
const CryptoJS = require("crypto-js");
const multer = require("multer");
const { FileUpload, AuditLog } = require("../models");

// Use memory storage — files go to IPFS, not disk
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
exports.upload = upload;

/**
 * Encrypt a buffer using AES-256
 */
function encryptBuffer(buffer) {
  const wordArray = CryptoJS.lib.WordArray.create(buffer);
  const encrypted = CryptoJS.AES.encrypt(wordArray, process.env.ENCRYPTION_KEY).toString();
  return Buffer.from(encrypted, "utf8");
}

/**
 * Upload buffer to IPFS via Pinata
 */
async function uploadToPinata(buffer, fileName) {
  const formData = new FormData();
  formData.append("file", buffer, {
    filename: fileName,
    contentType: "application/octet-stream"
  });

  const metadata = JSON.stringify({ name: fileName });
  formData.append("pinataMetadata", metadata);

  const options = JSON.stringify({ cidVersion: 1 });
  formData.append("pinataOptions", options);

  const response = await axios.post(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    formData,
    {
      headers: {
        ...formData.getHeaders(),
        pinata_api_key: process.env.PINATA_API_KEY,
        pinata_secret_api_key: process.env.PINATA_SECRET_KEY
      },
      maxBodyLength: Infinity
    }
  );

  return response.data.IpfsHash; // CID
}

/**
 * POST /api/upload/medical-record
 * Encrypts file and uploads to IPFS; returns CID for blockchain storage
 */
exports.uploadMedicalRecord = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const { patientWallet, recordType, description } = req.body;
    if (!patientWallet) return res.status(400).json({ error: "patientWallet required" });

    // 1. Encrypt the file
    const encryptedBuffer = encryptBuffer(req.file.buffer);

    // 2. Upload encrypted file to IPFS
    const cid = await uploadToPinata(encryptedBuffer, `encrypted_${req.file.originalname}`);

    // 3. Save metadata to MongoDB (for off-chain search/UI)
    const fileRecord = await FileUpload.create({
      patientWallet: patientWallet.toLowerCase(),
      uploadedBy: req.user.walletAddress,
      ipfsCID: cid,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      recordType: recordType || "General",
      description: description || "",
      isEncrypted: true
    });

    await AuditLog.create({
      action: "FILE_UPLOADED",
      performedBy: req.user.walletAddress,
      targetUser: patientWallet.toLowerCase(),
      details: { cid, fileName: req.file.originalname, recordType }
    });

    res.json({
      success: true,
      cid,
      fileId: fileRecord._id,
      message: "File encrypted and uploaded to IPFS"
    });
  } catch (err) {
    console.error("Upload error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /api/upload/decrypt
 * Decrypts a file fetched from IPFS by CID
 */
exports.decryptFile = async (req, res) => {
  try {
    const { cid } = req.body;
    if (!cid) return res.status(400).json({ error: "CID required" });

    // Fetch from IPFS gateway
    const response = await axios.get(`https://gateway.pinata.cloud/ipfs/${cid}`, {
      responseType: "arraybuffer"
    });

    // Decrypt
    const encryptedStr = Buffer.from(response.data).toString("utf8");
    const decrypted = CryptoJS.AES.decrypt(encryptedStr, process.env.ENCRYPTION_KEY);
    const decryptedBuffer = Buffer.from(decrypted.toString(CryptoJS.enc.Base64), "base64");

    res.set("Content-Type", "application/octet-stream");
    res.send(decryptedBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/upload/files/:patientWallet
 * List all uploaded files for a patient (off-chain records)
 */
exports.getPatientFiles = async (req, res) => {
  try {
    const { patientWallet } = req.params;
    const files = await FileUpload.find({
      patientWallet: patientWallet.toLowerCase()
    }).sort({ createdAt: -1 });

    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
