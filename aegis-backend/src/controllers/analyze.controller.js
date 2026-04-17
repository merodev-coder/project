const Audit = require("../models/Audit.model");
const User = require("../models/User.model");
const ollamaService = require("../services/ollama.service");
const { log } = require("../utils/dbLogger");
const logger = require("../utils/logger");
const { v4: uuidv4 } = require("uuid");

// ─── Helper: build and save audit ─────────────────────────────────────────
const createAndRunAudit = async ({ userId, type, title, content, language, io, req }) => {
  // 1. Create audit in "processing" state
  const audit = await Audit.create({
    userId,
    type,
    title,
    inputContent: content,
    language,
    status: "processing",
  });

  // 2. Emit real-time update via Socket.io
  if (io) {
    io.to(`user_${userId}`).emit("audit:started", {
      auditId: audit._id,
      type,
      message: "Analysis started...",
    });
  }

  try {
    // 3. Call Ollama
    const startTime = Date.now();
    let aiResult;

    if (type === "code") {
      aiResult = await ollamaService.analyzeCode(content, language);
    } else {
      aiResult = await ollamaService.analyzeLogs(content);
    }

    const processingTime = Date.now() - startTime;

    // 4. Attach unique IDs to threats
    const threats = (aiResult.threats || []).map((t) => ({
      ...t,
      id: t.id || uuidv4(),
    }));

    // 5. Update audit with results
    audit.threats = threats;
    audit.status = "completed";
    audit.processingTime = processingTime;
    audit.rawAiResponse = aiResult.rawResponse;
    audit.aiModel = aiResult.model || process.env.OLLAMA_MODEL || "llama3";
    audit.completedAt = new Date();
    await audit.save();

    // 6. Update user stats
    await User.findByIdAndUpdate(userId, {
      $inc: {
        auditCount: 1,
        threatCount: threats.length,
      },
    });

    // 7. Emit completion event
    if (io) {
      io.to(`user_${userId}`).emit("audit:completed", {
        auditId: audit._id,
        summary: audit.summary,
        threatCount: threats.length,
        processingTime,
      });
    }

    await log({
      level: "info",
      action: "AUDIT_COMPLETED",
      message: `${type} audit completed: ${threats.length} threats found`,
      userId,
      req,
      meta: { auditId: audit._id, threatCount: threats.length, processingTime },
    });

    return audit;
  } catch (error) {
    audit.status = "failed";
    await audit.save();

    if (io) {
      io.to(`user_${userId}`).emit("audit:failed", {
        auditId: audit._id,
        error: error.message,
      });
    }

    await log({
      level: "error",
      action: "AUDIT_FAILED",
      message: `Audit failed: ${error.message}`,
      userId,
      req,
      meta: { auditId: audit._id },
    });

    throw error;
  }
};

// @desc    Analyze code for vulnerabilities
// @route   POST /api/analyze/code
// @access  Private
const analyzeCode = async (req, res) => {
  try {
    const { code, language = "unknown", title } = req.body;
    const io = req.app.get("io");

    const audit = await createAndRunAudit({
      userId: req.user._id,
      type: "code",
      title: title || `Code Analysis - ${language}`,
      content: code,
      language,
      io,
      req,
    });

    res.status(201).json({
      success: true,
      message: "Code analysis completed",
      audit: {
        id: audit._id,
        type: audit.type,
        status: audit.status,
        threats: audit.threats,
        summary: audit.summary,
        processingTime: audit.processingTime,
        aiModel: audit.aiModel,
        createdAt: audit.createdAt,
        completedAt: audit.completedAt,
      },
    });
  } catch (error) {
    logger.error(`analyzeCode error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: error.message || "Code analysis failed",
    });
  }
};

// @desc    Analyze logs for threats
// @route   POST /api/analyze/logs
// @access  Private
const analyzeLogs = async (req, res) => {
  try {
    const { logs, title } = req.body;
    const io = req.app.get("io");

    const audit = await createAndRunAudit({
      userId: req.user._id,
      type: "logs",
      title: title || "Log Analysis",
      content: logs,
      io,
      req,
    });

    res.status(201).json({
      success: true,
      message: "Log analysis completed",
      audit: {
        id: audit._id,
        type: audit.type,
        status: audit.status,
        threats: audit.threats,
        summary: audit.summary,
        processingTime: audit.processingTime,
        aiModel: audit.aiModel,
        createdAt: audit.createdAt,
        completedAt: audit.completedAt,
      },
    });
  } catch (error) {
    logger.error(`analyzeLogs error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: error.message || "Log analysis failed",
    });
  }
};

module.exports = { analyzeCode, analyzeLogs };
