const jwt = require("jsonwebtoken");
const logger = require("../utils/logger");

const setupSocketIO = (io) => {
  // ─── Socket Auth Middleware ────────────────────────────────────────────
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(" ")[1];

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.userRole = decoded.role;
      next();
    } catch (err) {
      return next(new Error("Invalid or expired token"));
    }
  });

  // ─── Connection Handler ────────────────────────────────────────────────
  io.on("connection", (socket) => {
    const userId = socket.userId;
    logger.info(`Socket connected: UserID ${userId} | Socket ${socket.id}`);

    // Join personal room for targeted events
    socket.join(`user_${userId}`);

    // Emit welcome
    socket.emit("connected", {
      message: "🛡️ Aegis real-time connection established",
      userId,
      socketId: socket.id,
      timestamp: new Date().toISOString(),
    });

    // ── Log stream subscription ──────────────────────────────────────
    socket.on("logs:subscribe", () => {
      socket.join(`logs_${userId}`);
      logger.info(`User ${userId} subscribed to live logs`);
      socket.emit("logs:subscribed", { message: "Live log stream active" });
    });

    socket.on("logs:unsubscribe", () => {
      socket.leave(`logs_${userId}`);
    });

    // ── Audit status subscription ────────────────────────────────────
    socket.on("audit:subscribe", ({ auditId }) => {
      if (auditId) socket.join(`audit_${auditId}`);
    });

    // ── Admin joins global room ──────────────────────────────────────
    if (socket.userRole === "admin") {
      socket.join("admin_room");
      logger.info(`Admin ${userId} joined admin room`);
    }

    // ── Ping/Pong for connection health ──────────────────────────────
    socket.on("ping", () => {
      socket.emit("pong", { timestamp: new Date().toISOString() });
    });

    // ── Disconnect ───────────────────────────────────────────────────
    socket.on("disconnect", (reason) => {
      logger.info(`Socket disconnected: UserID ${userId} | Reason: ${reason}`);
    });

    socket.on("error", (err) => {
      logger.error(`Socket error for user ${userId}: ${err.message}`);
    });
  });

  logger.info("✅ Socket.io handlers initialized");
};

// ─── Utility: emit live log entry to user ──────────────────────────────────
const emitLiveLog = (io, userId, logEntry) => {
  io.to(`logs_${userId}`).emit("logs:entry", {
    ...logEntry,
    timestamp: new Date().toISOString(),
  });
};

module.exports = { setupSocketIO, emitLiveLog };
