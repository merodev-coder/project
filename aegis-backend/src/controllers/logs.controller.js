/**
 * logs.controller.js
 *
 * Mock logs endpoint for testing the BackendLogs UI.
 * Returns sample log entries in the expected format.
 */

const logger = require("../utils/logger");

// @desc    Get mock logs for testing
// @route   GET /api/logs
// @access  Private (but works without auth for testing)
const getMockLogs = async (req, res) => {
  try {
    const sampleLogs = [
      {
        id: "log-1",
        timestamp: new Date(Date.now() - 300000).toISOString(), // 5 minutes ago
        level: "normal",
        message: "User authentication successful for user 'admin'",
        source: "auth-service",
        details: { userId: "admin", ip: "192.168.1.100" }
      },
      {
        id: "log-2", 
        timestamp: new Date(Date.now() - 240000).toISOString(), // 4 minutes ago
        level: "suspicious",
        message: "Multiple failed login attempts detected from IP 192.168.1.50",
        source: "auth-service",
        details: { ip: "192.168.1.50", attempts: 3 }
      },
      {
        id: "log-3",
        timestamp: new Date(Date.now() - 180000).toISOString(), // 3 minutes ago
        level: "attack",
        message: "SQL injection attempt blocked in user query",
        source: "api-gateway",
        details: { ip: "192.168.1.75", query: "SELECT * FROM users WHERE id = '1' OR '1'='1" }
      },
      {
        id: "log-4",
        timestamp: new Date(Date.now() - 120000).toISOString(), // 2 minutes ago
        level: "normal",
        message: "Database backup completed successfully",
        source: "backup-service",
        details: { size: "2.4GB", duration: "45s" }
      },
      {
        id: "log-5",
        timestamp: new Date(Date.now() - 60000).toISOString(), // 1 minute ago
        level: "suspicious",
        message: "Unusual API traffic pattern detected from IP 192.168.1.200",
        source: "rate-limiter",
        details: { ip: "192.168.1.200", requests: 150, timeframe: "1m" }
      }
    ];

    // Add some randomization to make it more realistic
    const logs = sampleLogs.map((log, index) => ({
      ...log,
      id: `log-${Date.now()}-${index}`,
      timestamp: new Date(Date.now() - (5 - index) * 60000).toISOString()
    }));

    logger.info(`Mock logs endpoint called: returning ${logs.length} entries`);

    res.json({
      success: true,
      logs,
      meta: {
        total: logs.length,
        generated: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error(`getMockLogs error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Failed to fetch logs"
    });
  }
};

module.exports = { getMockLogs };
