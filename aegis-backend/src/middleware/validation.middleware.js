const { body, validationResult } = require("express-validator");

// ── XSS sanitizer — strips <script>, on* attributes, javascript: URIs ───────
const stripXss = (value) => {
  if (typeof value !== "string") return value;
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/on\w+\s*=\s*(['"]?).*?\1/gi, "")
    .replace(/javascript\s*:/gi, "");
};

// Middleware to check validation results
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

// ── Strong password regex ────────────────────────────────────────────────────
// Min 8 chars, at least 1 uppercase, 1 lowercase, 1 digit, 1 special symbol
const STRONG_PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~])[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]{8,128}$/;

// Auth validators
const validateRegister = [
  body("username")
    .trim()
    .customSanitizer(stripXss)
    .isLength({ min: 3, max: 30 })
    .withMessage("Username must be 3-30 characters")
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage("Username can only contain letters, numbers, and underscores"),
  body("email")
    .trim()
    .customSanitizer(stripXss)
    .isEmail()
    .normalizeEmail()
    .withMessage("Please provide a valid email"),
  body("password")
    .isLength({ min: 8, max: 128 })
    .withMessage("Password must be 8-128 characters")
    .matches(STRONG_PASSWORD_RE)
    .withMessage(
      "Password must include at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),
  handleValidationErrors,
];

const validateLogin = [
  // Frontend sends { email, password }; value may be email or username
  body("email")
    .trim()
    .customSanitizer(stripXss)
    .notEmpty()
    .withMessage("Email or username is required")
    .isLength({ min: 3, max: 255 })
    .withMessage("Login identifier is invalid"),
  body("password").notEmpty().withMessage("Password is required"),
  handleValidationErrors,
];

// ── Forgot-password flow validators ──────────────────────────────────────────
const validateForgotPassword = [
  body("email")
    .trim()
    .customSanitizer(stripXss)
    .isEmail()
    .normalizeEmail()
    .withMessage("Please provide a valid email"),
  handleValidationErrors,
];

const validateVerifyOtp = [
  body("email")
    .trim()
    .customSanitizer(stripXss)
    .isEmail()
    .normalizeEmail()
    .withMessage("Please provide a valid email"),
  body("otp")
    .trim()
    .isLength({ min: 6, max: 6 })
    .withMessage("OTP must be exactly 6 digits")
    .isNumeric()
    .withMessage("OTP must contain only digits"),
  handleValidationErrors,
];

const validateResetPassword = [
  body("email")
    .trim()
    .customSanitizer(stripXss)
    .isEmail()
    .normalizeEmail()
    .withMessage("Please provide a valid email"),
  body("otp")
    .trim()
    .isLength({ min: 6, max: 6 })
    .withMessage("OTP must be exactly 6 digits")
    .isNumeric()
    .withMessage("OTP must contain only digits"),
  body("newPassword")
    .isLength({ min: 8, max: 128 })
    .withMessage("Password must be 8-128 characters")
    .matches(STRONG_PASSWORD_RE)
    .withMessage(
      "Password must include at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),
  handleValidationErrors,
];

// Analyze validators
const validateCodeAnalysis = [
  body("code")
    .notEmpty()
    .withMessage("Code content is required")
    .isLength({ max: 50000 })
    .withMessage("Code too large (max 50,000 characters)"),
  body("language")
    .optional()
    .isIn(["javascript", "python", "java", "c", "cpp", "php", "ruby", "go", "rust", "typescript", "other"])
    .withMessage("Unsupported language"),
  handleValidationErrors,
];

const validateLogAnalysis = [
  body("logs")
    .notEmpty()
    .withMessage("Log content is required")
    .isLength({ max: 50000 })
    .withMessage("Logs too large (max 50,000 characters)"),
  handleValidationErrors,
];

// Live-log URL validator
const validateLiveLogUrl = [
  body("url")
    .notEmpty()
    .withMessage("URL is required")
    .isURL({ protocols: ["http", "https"], require_protocol: true })
    .withMessage("Must be a valid HTTP/HTTPS URL"),
  handleValidationErrors,
];

// Chat validators
const validateChatMessage = [
  body("message")
    .notEmpty()
    .withMessage("Message is required")
    .isLength({ max: 5000 })
    .withMessage("Message too long (max 5,000 characters)"),
  body("chatId").optional().isMongoId().withMessage("Invalid chat ID"),
  handleValidationErrors,
];

module.exports = {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateVerifyOtp,
  validateResetPassword,
  validateCodeAnalysis,
  validateLogAnalysis,
  validateLiveLogUrl,
  validateChatMessage,
};
