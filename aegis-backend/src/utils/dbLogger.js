const SystemLog = require("../models/SystemLog.model");
const logger = require("./logger");

const log = async ({ level, action, message, userId, req, meta, duration }) => {
  try {
    await SystemLog.create({
      level,
      action,
      message,
      userId: userId || null,
      ip: req?.ip,
      userAgent: req?.headers?.["user-agent"],
      meta,
      duration,
    });
  } catch (err) {
    // Never crash app due to logging failure
    logger.error(`Failed to write system log: ${err.message}`);
  }
};

module.exports = { log };
