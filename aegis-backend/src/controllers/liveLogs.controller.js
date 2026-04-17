/**
 * liveLogs.controller.js
 *
 * Two modes:
 *   1. POST /api/analyze/live-logs        — raw log text in request body
 *   2. POST /api/analyze/live-logs/fetch   — fetch logs from a remote URL, then parse
 *
 * Both return the strict SIEM JSON schema.
 */

const axios = require("axios");
const { parseLogs } = require("../services/logParser.service");
const { log } = require("../utils/dbLogger");
const logger = require("../utils/logger");

// ─── Analyze raw logs sent directly in the body ──────────────────────────────
// @route  POST /api/analyze/live-logs
// @access Private
const analyzeLiveLogs = async (req, res) => {
  try {
    const { logs } = req.body;

    const startTime = Date.now();
    const result = parseLogs(logs);
    const duration = Date.now() - startTime;

    logger.info(
      `Live-log analysis: ${result.summary.total_logs} lines, ` +
        `${result.summary.threats_found} threats in ${duration}ms`
    );

    await log({
      level: "info",
      action: "LIVE_LOG_ANALYSIS",
      message: `Parsed ${result.summary.total_logs} log lines — ${result.summary.threats_found} threats`,
      userId: req.user._id,
      req,
      meta: { ...result.summary, durationMs: duration },
    });

    // Emit threats to Socket.io if any are critical
    const io = req.app.get("io");
    if (io && result.summary.critical_count > 0) {
      io.to(`user_${req.user._id}`).emit("threat:critical", {
        count: result.summary.critical_count,
        threats: result.identified_threats.filter((t) => t.severity === "CRITICAL"),
      });
    }

    res.json({ success: true, ...result });
  } catch (error) {
    logger.error(`analyzeLiveLogs error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: error.message || "Live log analysis failed",
    });
  }
};

// ─── Fetch logs from a remote API URL, then parse ────────────────────────────
// @route  POST /api/analyze/live-logs/fetch
// @access Private
const fetchAndAnalyzeLogs = async (req, res) => {
  try {
    const { url } = req.body;

    // Fetch remote logs
    logger.info(`Fetching live logs from: ${url}`);
    const response = await axios.get(url, {
      timeout: 15000,
      maxContentLength: 10 * 1024 * 1024, // 10 MB cap
      responseType: "text",
      headers: { Accept: "text/plain, application/json" },
    });

    // If the response is JSON with a "logs" or "data" key, extract the text
    let rawText = "";
    if (typeof response.data === "string") {
      rawText = response.data;
    } else if (typeof response.data === "object") {
      rawText =
        response.data.logs ||
        response.data.data ||
        response.data.content ||
        JSON.stringify(response.data, null, 2);
    }

    if (!rawText.trim()) {
      return res.status(400).json({
        success: false,
        message: "Remote URL returned empty content",
      });
    }

    const startTime = Date.now();
    const result = parseLogs(rawText);
    const duration = Date.now() - startTime;

    logger.info(
      `Remote-log analysis (${url}): ${result.summary.total_logs} lines, ` +
        `${result.summary.threats_found} threats in ${duration}ms`
    );

    await log({
      level: "info",
      action: "LIVE_LOG_FETCH_ANALYSIS",
      message: `Fetched & parsed ${result.summary.total_logs} lines from ${url}`,
      userId: req.user._id,
      req,
      meta: { url, ...result.summary, durationMs: duration },
    });

    const io = req.app.get("io");
    if (io && result.summary.critical_count > 0) {
      io.to(`user_${req.user._id}`).emit("threat:critical", {
        count: result.summary.critical_count,
        threats: result.identified_threats.filter((t) => t.severity === "CRITICAL"),
      });
    }

    res.json({ success: true, sourceUrl: url, ...result });
  } catch (error) {
    // Distinguish fetch errors from parse errors
    if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND") {
      return res.status(502).json({
        success: false,
        message: `Cannot reach the log source: ${error.message}`,
      });
    }
    if (error.code === "ECONNABORTED") {
      return res.status(504).json({
        success: false,
        message: "Log source timed out (15 s limit)",
      });
    }

    logger.error(`fetchAndAnalyzeLogs error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch and analyze remote logs",
    });
  }
};

module.exports = { analyzeLiveLogs, fetchAndAnalyzeLogs };
