const express = require("express");
const router = express.Router();
const { getMockLogs } = require("../controllers/logs.controller");
const { protect } = require("../middleware/auth.middleware");

// Mock logs endpoint - works without auth for testing, but can be protected
router.get("/", getMockLogs);

// Protected version (if needed in the future)
// router.get("/", protect, getMockLogs);

module.exports = router;
