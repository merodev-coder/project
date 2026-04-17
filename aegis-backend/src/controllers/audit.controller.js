const Audit = require("../models/Audit.model");
const logger = require("../utils/logger");

// @desc    Get audit history for current user
// @route   GET /api/audits
// @access  Private
const getAuditHistory = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const type = req.query.type; // filter by type: code|logs
    const status = req.query.status; // filter by status

    const filter = { userId: req.user._id };
    if (type) filter.type = type;
    if (status) filter.status = status;

    const [audits, total] = await Promise.all([
      Audit.find(filter)
        .select("-inputContent -rawAiResponse") // Exclude heavy fields for listing
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Audit.countDocuments(filter),
    ]);

    res.json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      audits,
    });
  } catch (error) {
    logger.error(`getAuditHistory error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to get audit history" });
  }
};

// @desc    Get single audit by ID
// @route   GET /api/audits/:id
// @access  Private
const getAuditById = async (req, res) => {
  try {
    const audit = await Audit.findOne({
      _id: req.params.id,
      userId: req.user._id, // Users can only see their own audits
    });

    if (!audit) {
      return res.status(404).json({ success: false, message: "Audit not found" });
    }

    res.json({ success: true, audit });
  } catch (error) {
    logger.error(`getAuditById error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to get audit" });
  }
};

// @desc    Delete an audit
// @route   DELETE /api/audits/:id
// @access  Private
const deleteAudit = async (req, res) => {
  try {
    const audit = await Audit.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!audit) {
      return res.status(404).json({ success: false, message: "Audit not found" });
    }

    res.json({ success: true, message: "Audit deleted successfully" });
  } catch (error) {
    logger.error(`deleteAudit error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to delete audit" });
  }
};

// @desc    Get all audits (admin)
// @route   GET /api/audits/admin/all
// @access  Admin
const getAllAuditsAdmin = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [audits, total] = await Promise.all([
      Audit.find()
        .select("-inputContent -rawAiResponse")
        .populate("userId", "username email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Audit.countDocuments(),
    ]);

    res.json({ success: true, total, page, pages: Math.ceil(total / limit), audits });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get audits" });
  }
};

module.exports = { getAuditHistory, getAuditById, deleteAudit, getAllAuditsAdmin };
