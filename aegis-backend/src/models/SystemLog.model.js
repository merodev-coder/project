const mongoose = require("mongoose");

const systemLogSchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: ["info", "warn", "error", "debug", "security"],
      required: true,
    },
    action: {
      type: String,
      required: true,
      // e.g. "LOGIN_SUCCESS", "AUDIT_CREATED", "AI_CALL", "RATE_LIMIT_HIT"
    },
    message: {
      type: String,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    ip: { type: String },
    userAgent: { type: String },
    meta: {
      type: mongoose.Schema.Types.Mixed, // any extra data
    },
    duration: {
      type: Number, // milliseconds for timed operations
    },
  },
  {
    timestamps: true,
    // Auto-delete logs older than 30 days
    expireAfterSeconds: 2592000,
  }
);

systemLogSchema.index({ level: 1, createdAt: -1 });
systemLogSchema.index({ action: 1 });
systemLogSchema.index({ userId: 1 });

module.exports = mongoose.model("SystemLog", systemLogSchema);
