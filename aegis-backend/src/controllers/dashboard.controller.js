const Audit = require("../models/Audit.model");
const User = require("../models/User.model");
const SystemLog = require("../models/SystemLog.model");
const logger = require("../utils/logger");

// @desc    Get dashboard summary for current user
// @route   GET /api/dashboard/summary
// @access  Private
const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();

    // Today's date range
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    // Last 7 days
    const last7Days = new Date(now);
    last7Days.setDate(last7Days.getDate() - 7);

    // Run all queries in parallel for performance
    const [
      totalAudits,
      todayAudits,
      totalThreats,
      criticalThreats,
      highThreats,
      recentAudits,
      auditsByType,
      threatsByDay,
    ] = await Promise.all([
      // Total audits
      Audit.countDocuments({ userId }),

      // Today's audits
      Audit.countDocuments({ userId, createdAt: { $gte: todayStart } }),

      // Total threats across all audits
      Audit.aggregate([
        { $match: { userId, status: "completed" } },
        { $group: { _id: null, total: { $sum: "$summary.totalThreats" } } },
      ]),

      // Critical threats count
      Audit.aggregate([
        { $match: { userId, status: "completed" } },
        { $group: { _id: null, total: { $sum: "$summary.critical" } } },
      ]),

      // High threats count
      Audit.aggregate([
        { $match: { userId, status: "completed" } },
        { $group: { _id: null, total: { $sum: "$summary.high" } } },
      ]),

      // Recent 5 audits
      Audit.find({ userId })
        .select("type title status summary createdAt completedAt processingTime")
        .sort({ createdAt: -1 })
        .limit(5),

      // Audits grouped by type
      Audit.aggregate([
        { $match: { userId } },
        { $group: { _id: "$type", count: { $sum: 1 } } },
      ]),

      // Threats per day (last 7 days)
      Audit.aggregate([
        {
          $match: {
            userId,
            status: "completed",
            createdAt: { $gte: last7Days },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            threats: { $sum: "$summary.totalThreats" },
            audits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Format audit types as object
    const auditTypeMap = {};
    auditsByType.forEach((a) => {
      auditTypeMap[a._id] = a.count;
    });

    res.json({
      success: true,
      summary: {
        totalAudits,
        todayAudits,
        totalThreats: totalThreats[0]?.total || 0,
        criticalThreats: criticalThreats[0]?.total || 0,
        highThreats: highThreats[0]?.total || 0,
        securityScore: calculateSecurityScore(
          criticalThreats[0]?.total || 0,
          highThreats[0]?.total || 0,
          totalAudits
        ),
      },
      auditsByType: auditTypeMap,
      recentAudits,
      threatsByDay,
      generatedAt: new Date(),
    });
  } catch (error) {
    logger.error(`getDashboardSummary error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to get dashboard data" });
  }
};

// @desc    Get admin-level stats
// @route   GET /api/dashboard/admin
// @access  Admin
const getAdminStats = async (req, res) => {
  try {
    const [totalUsers, totalAudits, activeUsers, recentLogs] = await Promise.all([
      User.countDocuments(),
      Audit.countDocuments(),
      User.countDocuments({ isActive: true }),
      SystemLog.find()
        .sort({ createdAt: -1 })
        .limit(20)
        .populate("userId", "username"),
    ]);

    const threatStats = await Audit.aggregate([
      { $match: { status: "completed" } },
      {
        $group: {
          _id: null,
          totalThreats: { $sum: "$summary.totalThreats" },
          critical: { $sum: "$summary.critical" },
          high: { $sum: "$summary.high" },
          medium: { $sum: "$summary.medium" },
          low: { $sum: "$summary.low" },
        },
      },
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        totalAudits,
        threats: threatStats[0] || {},
      },
      recentActivity: recentLogs,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get admin stats" });
  }
};

// @desc    Get system logs stream (last N logs)
// @route   GET /api/dashboard/logs
// @access  Private
const getSystemLogs = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const level = req.query.level;
    const filter = {};
    if (level) filter.level = level;
    // Regular users only see their own logs
    if (req.user.role !== "admin") filter.userId = req.user._id;

    const logs = await SystemLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("userId", "username");

    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get logs" });
  }
};

// ─── Helper ─────────────────────────────────────────────────────────────────
function calculateSecurityScore(critical, high, totalAudits) {
  if (totalAudits === 0) return 100;
  const penalty = critical * 20 + high * 10;
  const score = Math.max(0, 100 - penalty);
  return Math.round(score);
}

module.exports = { getDashboardSummary, getAdminStats, getSystemLogs };
