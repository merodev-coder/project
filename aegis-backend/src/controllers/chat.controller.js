const Chat = require("../models/Chat.model");
const ollamaService = require("../services/ollama.service");
const { log } = require("../utils/dbLogger");
const logger = require("../utils/logger");

// @desc    Send a message and get AI response
// @route   POST /api/chat/message
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const { message, chatId } = req.body;
    const io = req.app.get("io");

    let chat;

    if (chatId) {
      // Continue existing chat
      chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
      if (!chat) {
        return res.status(404).json({ success: false, message: "Chat not found" });
      }
    } else {
      // Create new chat
      chat = await Chat.create({
        userId: req.user._id,
        messages: [],
      });
    }

    // Add user message
    chat.messages.push({ role: "user", content: message });

    // Emit typing indicator
    if (io) {
      io.to(`user_${req.user._id}`).emit("chat:typing", {
        chatId: chat._id,
        isTyping: true,
      });
    }

    // Build message history for Ollama (last 20 messages to stay in context)
    const recentMessages = chat.messages.slice(-20).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // Call AI
    const aiResponse = await ollamaService.chat(recentMessages);

    // Add assistant response
    chat.messages.push({ role: "assistant", content: aiResponse.content });
    await chat.save();

    // Stop typing indicator
    if (io) {
      io.to(`user_${req.user._id}`).emit("chat:typing", {
        chatId: chat._id,
        isTyping: false,
      });
      // Emit new message event
      io.to(`user_${req.user._id}`).emit("chat:message", {
        chatId: chat._id,
        role: "assistant",
        content: aiResponse.content,
      });
    }

    await log({
      level: "info",
      action: "CHAT_MESSAGE",
      message: `Chat message sent`,
      userId: req.user._id,
      req,
      meta: { chatId: chat._id },
    });

    res.json({
      success: true,
      chatId: chat._id,
      userMessage: message,
      aiResponse: aiResponse.content,
      model: aiResponse.model,
    });
  } catch (error) {
    logger.error(`sendMessage error: ${error.message}`);

    // Stop typing indicator on error
    const io = req.app.get("io");
    if (io) {
      io.to(`user_${req.user._id}`).emit("chat:typing", { isTyping: false });
    }

    res.status(500).json({
      success: false,
      message: error.message || "Failed to get AI response",
    });
  }
};

// @desc    Stream a message response via SSE
// @route   POST /api/chat/stream
// @access  Private
const streamMessage = async (req, res) => {
  const { message, chatId } = req.body;

  // ── SSE headers ──────────────────────────────────────────────────────────
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
  res.flushHeaders();

  let chat;
  let fullContent = "";

  try {
    // ── Resolve or create chat ────────────────────────────────────────────
    if (chatId) {
      chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
      if (!chat) {
        res.write(`data: ${JSON.stringify({ error: "Chat not found" })}\n\n`);
        return res.end();
      }
    } else {
      chat = await Chat.create({ userId: req.user._id, messages: [] });
    }

    // Add user message to history
    chat.messages.push({ role: "user", content: message });

    // Send chatId back immediately so frontend can track the conversation
    res.write(`data: ${JSON.stringify({ chatId: chat._id })}\n\n`);

    // ── Call Ollama with streaming ────────────────────────────────────────
    const recentMessages = chat.messages.slice(-20).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const ollamaRes = await ollamaService.chatStream(recentMessages);
    const stream = ollamaRes.data; // Node.js ReadableStream

    // ── Partial-JSON buffer ──────────────────────────────────────────────
    // Ollama sends newline-delimited JSON. A TCP chunk may contain a
    // partial JSON line, so we buffer until we hit a newline boundary.
    let buffer = "";

    stream.on("data", (chunk) => {
      buffer += chunk.toString();

      // Split on newlines — each complete line is one JSON object
      const lines = buffer.split("\n");
      // Keep the last element (may be incomplete)
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        try {
          const parsed = JSON.parse(trimmed);
          const token = parsed.message?.content || "";
          fullContent += token;

          // Forward token to client as SSE event
          res.write(`data: ${JSON.stringify({ token, done: !!parsed.done })}\n\n`);
        } catch (_) {
          // Truly malformed line — skip it
          logger.warn("Skipped malformed Ollama chunk");
        }
      }
    });

    stream.on("end", async () => {
      // Flush any remaining buffer
      if (buffer.trim()) {
        try {
          const parsed = JSON.parse(buffer.trim());
          const token = parsed.message?.content || "";
          fullContent += token;
          res.write(`data: ${JSON.stringify({ token, done: true })}\n\n`);
        } catch (_) {}
      }

      // Persist assistant response
      chat.messages.push({ role: "assistant", content: fullContent });
      await chat.save();

      await log({
        level: "info",
        action: "CHAT_STREAM",
        message: "Streamed chat response completed",
        userId: req.user._id,
        req,
        meta: { chatId: chat._id },
      });

      // Final SSE signal and close
      res.write(`data: [DONE]\n\n`);
      res.end();
    });

    stream.on("error", (err) => {
      logger.error(`Stream error: ${err.message}`);
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    });

    // If the client disconnects early, abort the Ollama stream
    req.on("close", () => {
      stream.destroy();
    });
  } catch (error) {
    logger.error(`streamMessage error: ${error.message}`);
    res.write(`data: ${JSON.stringify({ error: error.message || "Failed to stream AI response" })}\n\n`);
    res.end();
  }
};

// @desc    Get all chats for user
// @route   GET /api/chat
// @access  Private
const getChats = async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.user._id, isActive: true })
      .select("title totalMessages lastMessageAt createdAt")
      .sort({ lastMessageAt: -1 })
      .limit(50);

    res.json({ success: true, chats });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get chats" });
  }
};

// @desc    Get single chat with messages
// @route   GET /api/chat/:id
// @access  Private
const getChatById = async (req, res) => {
  try {
    const chat = await Chat.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!chat) {
      return res.status(404).json({ success: false, message: "Chat not found" });
    }

    res.json({ success: true, chat });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get chat" });
  }
};

// @desc    Delete a chat
// @route   DELETE /api/chat/:id
// @access  Private
const deleteChat = async (req, res) => {
  try {
    const chat = await Chat.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!chat) {
      return res.status(404).json({ success: false, message: "Chat not found" });
    }

    res.json({ success: true, message: "Chat deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete chat" });
  }
};

// @desc    Clear chat messages
// @route   DELETE /api/chat/:id/messages
// @access  Private
const clearChatMessages = async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, userId: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: "Chat not found" });

    chat.messages = [];
    chat.totalMessages = 0;
    chat.title = "New Chat";
    await chat.save();

    res.json({ success: true, message: "Chat cleared" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to clear chat" });
  }
};

module.exports = { sendMessage, streamMessage, getChats, getChatById, deleteChat, clearChatMessages };
