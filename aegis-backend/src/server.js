require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const connectDB = require("./config/db");
const logger = require("./utils/logger");
const { setupSocketIO } = require("./socket/socketHandler");

const authRoutes = require("./routes/auth.routes");
const auditRoutes = require("./routes/audit.routes");
const analyzeRoutes = require("./routes/analyze.routes");
const chatRoutes = require("./routes/chat.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const healthRoutes = require("./routes/health.routes");
const logsRoutes = require("./routes/logs.routes");
const proxyRoutes = require("./routes/proxy.routes");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [
      "https://ultimatebot.netlify.app", // Production URL
      "http://localhost:5173",           // Development URL
      "http://localhost:5174",           // Alternative dev port
      "http://localhost:5173/Aegis-AI", // Dev with base path
      "http://localhost:5174/Aegis-AI"  // Alternative dev with base path
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  },
});
setupSocketIO(io);
app.set("io", io);

app.use(helmet());

app.use(
  cors({
    origin: [
      "https://ultimatebot.netlify.app", // Production URL
      "http://localhost:5173",           // Development URL
      "http://localhost:5174",           // Alternative dev port
      "http://localhost:5173/Aegis-AI", // Dev with base path
      "http://localhost:5174/Aegis-AI"  // Alternative dev with base path
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  morgan("combined", {
    stream: { write: (msg) => logger.http(msg.trim()) },
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/audits", auditRoutes);
app.use("/api/analyze", analyzeRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/logs", logsRoutes);
app.use("/api/proxy", proxyRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "🛡️ Aegis AI Backend is running",
    version: "1.0.0",
    status: "online",
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use((err, req, res, next) => {
  logger.error(`Unhandled error: ${err.message}`, { stack: err.stack });
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 5000;

/**
 * Boot: validate critical env, connect Atlas only, then listen (single HTTP+WS entry).
 */
async function start() {
  if (!process.env.JWT_SECRET || String(process.env.JWT_SECRET).length < 16) {
    logger.error("Startup aborted: JWT_SECRET must be set and at least 16 characters");
    process.exit(1);
  }

  try {
    await connectDB();
  } catch (err) {
    logger.error("Startup aborted: database connection required before accepting traffic", {
      code: err.code,
      message: err.message,
    });
    process.exit(1);
  }

  // Try to start on the default port, if it fails try the next available port
  const startServer = (port) => {
    server.listen(port, () => {
      logger.info(`Aegis AI Backend listening on port ${port}`);
      logger.info(`API endpoints available at http://localhost:${port}/api`);
      logger.info(`Health check: http://localhost:${port}/api/health`);
      
      // Write the actual port to a file for the frontend to read
      const fs = require('fs');
      const path = require('path');
      const portFile = path.join(__dirname, '..', '..', '.backend-port');
      fs.writeFileSync(portFile, port.toString());
    });
  };

  // Handle port conflicts by trying the next port
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const newPort = DEFAULT_PORT + 1;
      logger.warn(`Port ${DEFAULT_PORT} is in use, trying port ${newPort}`);
      startServer(newPort);
    } else {
      logger.error('Server error:', err);
      process.exit(1);
    }
  });

  startServer(DEFAULT_PORT);
}

start().catch((err) => {
  logger.error("Fatal startup error", { message: err.message, stack: err.stack });
  process.exit(1);
});

module.exports = { app, server, io };
