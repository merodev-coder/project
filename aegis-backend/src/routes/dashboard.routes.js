const express = require("express");
const router = express.Router();
const {
  getDashboardSummary,
  getAdminStats,
  getSystemLogs,
} = require("../controllers/dashboard.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

router.get("/summary", protect, getDashboardSummary);
router.get("/logs", protect, getSystemLogs);
router.get("/admin", protect, adminOnly, getAdminStats);

module.exports = router;
