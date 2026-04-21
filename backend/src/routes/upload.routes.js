const express = require("express");
const router  = express.Router();
const uploadCtrl = require("../controllers/upload.controller");
const { authenticate } = require("../middleware/auth.middleware");

// POST /api/upload/medical-record → encrypt + upload to IPFS
router.post(
  "/medical-record",
  authenticate,
  uploadCtrl.upload.single("file"),
  uploadCtrl.uploadMedicalRecord
);

// POST /api/upload/decrypt → decrypt file by CID
router.post("/decrypt", authenticate, uploadCtrl.decryptFile);

// GET /api/upload/files/:patientWallet → list patient's uploaded files
router.get("/files/:patientWallet", authenticate, uploadCtrl.getPatientFiles);

module.exports = router;
