const rateLimit = require("express-rate-limit");
const logger = require("../utils/logger");

// General API rate limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
  handler: (req, res, next, options) => {
    logger.warn(`Rate limit exceeded - IP: ${req.ip}, Path: ${req.path}`);
    res.status(429).json(options.message);
  },
});

// Strict AI endpoint limiter — 5 requests per minute per IP
const aiLimiter = rateLimit({
  windowMs: parseInt(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  max: parseInt(process.env.AI_RATE_LIMIT_MAX) || 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Rate limit per user ID if authenticated, otherwise by IP
    return req.user ? `user_${req.user._id}` : req.ip;
  },
  message: {
    success: false,
    message: "AI rate limit exceeded. Maximum 5 requests per minute to protect server resources.",
    retryAfter: 60,
  },
  handler: (req, res, next, options) => {
    const identifier = req.user ? `UserID: ${req.user._id}` : `IP: ${req.ip}`;
    logger.warn(`AI rate limit hit - ${identifier}, Path: ${req.path}`);
    res.status(429).json(options.message);
  },
});

// Auth endpoint limiter — prevent brute force
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
  skipSuccessfulRequests: true,
});

// Strict forgot-password limiter — 3 requests per 15 min per IP
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password reset requests. Please try again after 15 minutes.",
  },
  handler: (req, res, next, options) => {
    logger.warn(`Forgot-password rate limit hit - IP: ${req.ip}`);
    res.status(429).json(options.message);
  },
});

module.exports = { generalLimiter, aiLimiter, authLimiter, forgotPasswordLimiter };
