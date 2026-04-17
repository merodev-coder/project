const express = require("express");
const router = express.Router();
const {
  getAuditHistory,
  getAuditById,
  deleteAudit,
  getAllAuditsAdmin,
} = require("../controllers/audit.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

router.get("/", protect, getAuditHistory);
router.get("/admin/all", protect, adminOnly, getAllAuditsAdmin);
router.get("/:id", protect, getAuditById);
router.delete("/:id", protect, deleteAudit);

module.exports = router;
