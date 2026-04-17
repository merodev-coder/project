const mongoose = require("mongoose");
const ollamaService = require("../services/ollama.service");

// @desc    Full health check
// @route   GET /api/health
// @access  Public
const healthCheck = async (req, res) => {
  const startTime = Date.now();

  // Check MongoDB
  let dbStatus = "offline";
  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.admin().ping();
      dbStatus = "online";
    }
  } catch (_) {
    dbStatus = "offline";
  }

  // Check Ollama
  const ollamaStatus = await ollamaService.checkOllamaStatus();

  const allHealthy = dbStatus === "online" && ollamaStatus.online;

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    responseTime: `${Date.now() - startTime}ms`,
    services: {
      database: {
        status: dbStatus,
        type: "MongoDB",
      },
      ai: {
        status: ollamaStatus.online ? "online" : "offline",
        type: "Ollama",
        activeModel: ollamaStatus.activeModel,
        availableModels: ollamaStatus.models,
      },
      api: {
        status: "online",
        version: "1.0.0",
        uptime: Math.floor(process.uptime()) + "s",
        memory: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      },
    },
  });
};

module.exports = { healthCheck };
