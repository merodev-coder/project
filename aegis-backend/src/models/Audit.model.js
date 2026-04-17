const mongoose = require("mongoose");

const threatSchema = new mongoose.Schema({
  id: { type: String },
  title: { type: String, required: true },
  description: { type: String },
  severity: {
    type: String,
    enum: ["critical", "high", "medium", "low", "info"],
    required: true,
  },
  line: { type: Number },
  file: { type: String },
  category: { type: String },   // e.g. "SQL Injection", "XSS", "Buffer Overflow"
  suggestion: { type: String }, // AI-generated fix suggestion
  cwe: { type: String },        // CWE identifier, e.g. "CWE-89"
  cvss: { type: Number },       // CVSS score 0-10
});

const auditSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["code", "logs", "network", "system"],
      required: true,
    },
    title: {
      type: String,
      default: "Security Audit",
    },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },
    inputContent: {
      type: String,
      required: true,
      maxlength: [50000, "Input content too large"],
    },
    language: {
      type: String,  // for code audits: js, python, java, etc.
    },
    threats: [threatSchema],
    summary: {
      totalThreats: { type: Number, default: 0 },
      critical: { type: Number, default: 0 },
      high: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      low: { type: Number, default: 0 },
      info: { type: Number, default: 0 },
    },
    aiModel: {
      type: String,
      default: "llama3",
    },
    processingTime: {
      type: Number, // milliseconds
    },
    rawAiResponse: {
      type: String,
      select: false, // Hidden from default queries
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-calculate summary on save
auditSchema.pre("save", function (next) {
  if (this.threats && this.threats.length > 0) {
    this.summary = {
      totalThreats: this.threats.length,
      critical: this.threats.filter((t) => t.severity === "critical").length,
      high: this.threats.filter((t) => t.severity === "high").length,
      medium: this.threats.filter((t) => t.severity === "medium").length,
      low: this.threats.filter((t) => t.severity === "low").length,
      info: this.threats.filter((t) => t.severity === "info").length,
    };
  }
  next();
});

// Index for fast queries
auditSchema.index({ userId: 1, createdAt: -1 });
auditSchema.index({ status: 1 });
auditSchema.index({ "summary.critical": -1 });

module.exports = mongoose.model("Audit", auditSchema);
