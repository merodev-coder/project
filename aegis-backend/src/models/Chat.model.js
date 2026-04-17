const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["user", "assistant", "system"],
    required: true,
  },
  content: {
    type: String,
    required: true,
    maxlength: [10000, "Message too long"],
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  tokens: {
    type: Number, // approximate token count
  },
});

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      default: "New Chat",
      maxlength: [100, "Title too long"],
    },
    messages: [messageSchema],
    context: {
      // Optional: link chat to a specific audit
      auditId: { type: mongoose.Schema.Types.ObjectId, ref: "Audit" },
      auditType: { type: String },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    totalMessages: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Update lastMessageAt and totalMessages on save
chatSchema.pre("save", function (next) {
  if (this.messages && this.messages.length > 0) {
    this.lastMessageAt = new Date();
    this.totalMessages = this.messages.length;
    // Auto-title from first user message
    if (this.title === "New Chat" && this.messages.length > 0) {
      const firstUserMsg = this.messages.find((m) => m.role === "user");
      if (firstUserMsg) {
        this.title = firstUserMsg.content.substring(0, 60) + "...";
      }
    }
  }
  next();
});

chatSchema.index({ userId: 1, lastMessageAt: -1 });

module.exports = mongoose.model("Chat", chatSchema);
