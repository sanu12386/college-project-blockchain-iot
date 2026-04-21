const express = require("express");
const router = express.Router();
const authCtrl = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/auth.middleware");

// GET  /api/auth/nonce    → get signing nonce
router.post("/nonce",   authCtrl.getNonce);

// POST /api/auth/verify   → verify MetaMask signature, get JWT
router.post("/verify",   authCtrl.verifySignature);

// POST /api/auth/register → register/update user profile
router.post("/register", authCtrl.register);

// GET  /api/auth/me       → current user info
router.get("/me", authenticate, authCtrl.getMe);

module.exports = router;
