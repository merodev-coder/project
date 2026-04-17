const express = require("express");
const router = express.Router();
const {
  sendMessage,
  streamMessage,
  getChats,
  getChatById,
  deleteChat,
  clearChatMessages,
} = require("../controllers/chat.controller");
const { protect } = require("../middleware/auth.middleware");
const { aiLimiter } = require("../middleware/rateLimiter.middleware");
const { validateChatMessage } = require("../middleware/validation.middleware");

router.get("/", protect, getChats);
router.post("/message", protect, aiLimiter, validateChatMessage, sendMessage);
router.post("/stream", protect, aiLimiter, validateChatMessage, streamMessage);
router.get("/:id", protect, getChatById);
router.delete("/:id", protect, deleteChat);
router.delete("/:id/messages", protect, clearChatMessages);

module.exports = router;
