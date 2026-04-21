const jwt = require("jsonwebtoken");
const { ethers } = require("ethers");
const { User, AuditLog } = require("../models");

/**
 * POST /api/auth/nonce
 * Returns a random nonce for the wallet to sign (anti-replay)
 */
const nonceStore = new Map(); // In production use Redis

exports.getNonce = async (req, res) => {
  try {
    const { walletAddress } = req.body;
    if (!walletAddress) return res.status(400).json({ error: "walletAddress required" });

    const nonce = Math.floor(Math.random() * 1_000_000).toString();
    nonceStore.set(walletAddress.toLowerCase(), nonce);

    // expire nonce after 5 minutes
    setTimeout(() => nonceStore.delete(walletAddress.toLowerCase()), 5 * 60 * 1000);

    res.json({ nonce, message: `Sign this message to login to HealthChain: ${nonce}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /api/auth/verify
 * Verifies the signed nonce, returns JWT
 */
exports.verifySignature = async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;
    if (!walletAddress || !signature) {
      return res.status(400).json({ error: "walletAddress and signature required" });
    }

    const addr = walletAddress.toLowerCase();
    const nonce = nonceStore.get(addr);
    if (!nonce) return res.status(401).json({ error: "Nonce not found or expired. Request a new nonce." });

    // Recover the signer from the signature
    const message = `Sign this message to login to HealthChain: ${nonce}`;
    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== addr) {
      return res.status(401).json({ error: "Signature verification failed" });
    }

    // Clear nonce
    nonceStore.delete(addr);

    // Find or create user record
    let user = await User.findOne({ walletAddress: addr });
    if (!user) {
      // Create minimal user entry; full registration happens via /api/auth/register
      user = await User.create({ walletAddress: addr, role: "patient", name: "New User" });
    }

    user.lastLogin = new Date();
    await user.save();

    // Issue JWT
    const token = jwt.sign(
      { walletAddress: addr, role: user.role, userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    // Audit log
    await AuditLog.create({
      action: "USER_LOGIN",
      performedBy: addr,
      details: { method: "MetaMask" }
    });

    res.json({ token, user: { walletAddress: addr, role: user.role, name: user.name } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /api/auth/register
 * Register user role and profile in MongoDB
 */
exports.register = async (req, res) => {
  try {
    const { walletAddress, role, name, email, phone, specialization, licenseNumber,
            hospitalName, insuranceCompany, pharmacyName } = req.body;

    if (!walletAddress || !role || !name) {
      return res.status(400).json({ error: "walletAddress, role, name required" });
    }

    const addr = walletAddress.toLowerCase();
    let user = await User.findOne({ walletAddress: addr });

    if (user) {
      // Update existing
      Object.assign(user, { role, name, email, phone, specialization, licenseNumber,
                            hospitalName, insuranceCompany, pharmacyName });
      await user.save();
    } else {
      user = await User.create({ walletAddress: addr, role, name, email, phone,
                                  specialization, licenseNumber, hospitalName,
                                  insuranceCompany, pharmacyName });
    }

    await AuditLog.create({
      action: "USER_REGISTERED",
      performedBy: addr,
      details: { role, name }
    });

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/auth/me
 * Returns current user info (requires JWT)
 */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findOne({ walletAddress: req.user.walletAddress });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
