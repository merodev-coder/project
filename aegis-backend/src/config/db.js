const mongoose = require("mongoose");
const logger = require("../utils/logger");

/**
 * Detect disallowed local MongoDB deployment targets (not password false positives).
 */
function usesDisallowedLocalMongoHost(uri) {
  // Standard: mongodb://localhost:27017 or mongodb://127.0.0.1:27017/...
  if (/\/\/(localhost|127\.0\.0\.1)([/:?]|$)/i.test(uri)) return true;
  // Replica set style: ...@localhost:27017
  if (/@(localhost|127\.0\.0\.1)([/:?]|$)/i.test(uri)) return true;
  return false;
}

function assertMongoUri(uri) {
  if (uri == null || typeof uri !== "string" || !uri.trim()) {
    const err = new Error(
      "MONGODB_URI is required. Set process.env.MONGODB_URI to your MongoDB Atlas connection string (no local MongoDB)."
    );
    err.code = "MONGODB_URI_MISSING";
    throw err;
  }
  const trimmed = uri.trim();
  if (!trimmed.startsWith("mongodb://") && !trimmed.startsWith("mongodb+srv://")) {
    const err = new Error("MONGODB_URI must begin with mongodb:// or mongodb+srv://");
    err.code = "MONGODB_URI_INVALID_SCHEME";
    throw err;
  }
  if (usesDisallowedLocalMongoHost(trimmed)) {
    const err = new Error(
      "Local MongoDB (localhost / 127.0.0.1) is not permitted. Use MongoDB Atlas only."
    );
    err.code = "MONGODB_URI_LOCAL_FORBIDDEN";
    throw err;
  }
}

/** Redact credentials for logs (never log raw URI). */
function redactMongoUri(uri) {
  try {
    return uri.replace(/\/\/([^/@:]+):[^@/]+@/, "//$1:***@");
  } catch {
    return "[redacted]";
  }
}

/**
 * Single database connection for the application.
 * Uses only process.env.MONGODB_URI (Atlas). Throws on validation or connection failure.
 */
const connectDB = async () => {
  assertMongoUri(process.env.MONGODB_URI);
  const uri = process.env.MONGODB_URI.trim();

  if (mongoose.connection.readyState === 1) {
    logger.warn("MongoDB already connected; skipping duplicate connect");
    return mongoose.connection;
  }

  try {
    // Single app connection: Atlas URI only from env (no localhost / no hardcoded URI).
    const conn = await mongoose.connect(process.env.MONGODB_URI.trim(), {
      serverSelectionTimeoutMS: 25_000,
    });

    logger.info("MongoDB Atlas: connected successfully", {
      hosts: conn.connection.host,
      database: conn.connection.name,
      readyState: conn.connection.readyState,
      uri: redactMongoUri(uri),
    });

    return conn;
  } catch (error) {
    logger.error("MongoDB Atlas: connection failed", {
      message: error.message,
      code: error.code,
      name: error.name,
      uri: redactMongoUri(uri),
    });
    throw error;
  }
};

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB driver disconnected from cluster");
});

mongoose.connection.on("reconnected", () => {
  logger.info("MongoDB driver reconnected to cluster");
});

mongoose.connection.on("error", (err) => {
  logger.error("MongoDB connection error event", { message: err.message });
});

module.exports = connectDB;
