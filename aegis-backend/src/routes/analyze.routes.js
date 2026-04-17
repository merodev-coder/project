const express = require("express");
const router = express.Router();
const { analyzeCode, analyzeLogs } = require("../controllers/analyze.controller");
const { analyzeLiveLogs, fetchAndAnalyzeLogs } = require("../controllers/liveLogs.controller");
const { protect } = require("../middleware/auth.middleware");
const { aiLimiter } = require("../middleware/rateLimiter.middleware");
const {
  validateCodeAnalysis,
  validateLogAnalysis,
  validateLiveLogUrl,
} = require("../middleware/validation.middleware");

// All routes require auth + AI rate limit (5 req/min)
router.post("/code", protect, aiLimiter, validateCodeAnalysis, analyzeCode);
router.post("/logs", protect, aiLimiter, validateLogAnalysis, analyzeLogs);

// Live-log analysis (deterministic, no AI) — lighter rate limit
router.post("/live-logs", protect, validateLogAnalysis, analyzeLiveLogs);
router.post("/live-logs/fetch", protect, validateLiveLogUrl, fetchAndAnalyzeLogs);

module.exports = router;
