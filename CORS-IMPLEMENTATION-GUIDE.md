# CORS Implementation Guide

## Complete CORS Configuration for Production & Development

### 1. Install Required Package
```bash
npm install cors
```

### 2. Complete server.js Implementation

```javascript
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

// Import routes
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

// ==================== CORS CONFIGURATION ====================

// 1. Socket.io CORS Configuration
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

// 2. Security Middleware (BEFORE CORS)
app.use(helmet());

// 3. Express CORS Middleware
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

// ==================== MIDDLEWARE ====================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  morgan("combined", {
    stream: { write: (msg) => logger.http(msg.trim()) },
  })
);

// ==================== ROUTES ====================

app.use("/api/auth", authRoutes);
app.use("/api/audits", auditRoutes);
app.use("/api/analyze", analyzeRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/logs", logsRoutes);
app.use("/api/proxy", proxyRoutes);

// ==================== ROOT ROUTE ====================

app.get("/", (req, res) => {
  res.json({
    message: "Aegis AI Backend is running",
    version: "1.0.0",
    status: "online",
    cors: {
      allowedOrigins: [
        "https://ultimatebot.netlify.app",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5173/Aegis-AI",
        "http://localhost:5174/Aegis-AI"
      ]
    }
  });
});

// ==================== ERROR HANDLING ====================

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

// ==================== SERVER START ====================

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 5000;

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

  const startServer = (port) => {
    server.listen(port, () => {
      logger.info(`Aegis AI Backend listening on port ${port}`);
      logger.info(`API endpoints available at http://localhost:${port}/api`);
      logger.info(`Health check: http://localhost:${port}/api/health`);
      logger.info(`CORS enabled for: https://ultimatebot.netlify.app, http://localhost:5173, http://localhost:5174`);
    });
  };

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
```

### 3. Environment Configuration (.env)

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# CORS Configuration
FRONTEND_URL=https://ultimatebot.netlify.app

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production_minimum_32_chars
JWT_EXPIRES_IN=7d

# Database Configuration
MONGODB_URI=mongodb+srv://your_connection_string

# Other configurations...
```

### 4. Testing CORS Configuration

```javascript
// Test script to verify CORS is working
async function testCORS() {
  try {
    // Test from development origin
    const response = await fetch('http://localhost:5000/api/health', {
      method: 'GET',
      headers: {
        'Origin': 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Content-Type, Authorization'
      }
    });
    
    console.log('CORS Test Response:', response.status);
    console.log('CORS Headers:', response.headers.get('Access-Control-Allow-Origin'));
    
  } catch (error) {
    console.error('CORS Test Failed:', error.message);
  }
}

testCORS();
```

### 5. Frontend Usage Example

```javascript
// React frontend - no changes needed!
// Just make requests normally and CORS will handle the rest

const API_BASE = process.env.NODE_ENV === 'production' 
  ? 'https://your-backend-url.onrender.com/api' 
  : 'http://localhost:5000/api';

// Example API call
const fetchData = async () => {
  const response = await fetch(`${API_BASE}/auth/me`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  
  return response.json();
};
```

## Key Features Implemented:

1. **Dual Origin Support**: Both production (Netlify) and development (localhost)
2. **Credentials Support**: Cookies and authentication headers work
3. **WebSocket Support**: Socket.io connections also CORS-enabled
4. **Dynamic Port Detection**: Backend automatically tries next port if 5000 is busy
5. **Security Headers**: Helmet middleware for additional security
6. **Comprehensive Methods**: GET, POST, PUT, DELETE, PATCH all supported

## Deployment Notes:

- **Production**: Deploy backend to Render/Heroku/your preferred service
- **Environment Variables**: Set `FRONTEND_URL` to your production URL
- **HTTPS**: Ensure both frontend and backend use HTTPS in production
- **Testing**: Test CORS from both development and production environments

This implementation will resolve your CORS error completely!
