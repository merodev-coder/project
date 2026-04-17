const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  getAllUsers,
  logout,
  forgotPassword,
  verifyOtp,
  resetPassword,
} = require("../controllers/auth.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");
const {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateVerifyOtp,
  validateResetPassword,
} = require("../middleware/validation.middleware");
const { authLimiter, forgotPasswordLimiter } = require("../middleware/rateLimiter.middleware");

// Public — auth
router.post("/register", authLimiter, validateRegister, register);
router.post("/login", authLimiter, validateLogin, login);

// Public — forgot-password flow (stricter rate limit)
router.post("/forgot-password", forgotPasswordLimiter, validateForgotPassword, forgotPassword);
router.post("/verify-otp", forgotPasswordLimiter, validateVerifyOtp, verifyOtp);
router.post("/reset-password", forgotPasswordLimiter, validateResetPassword, resetPassword);

// Private
router.get("/me", protect, getMe);
router.put("/me", protect, updateMe);
router.put("/change-password", protect, changePassword);
router.post("/logout", protect, logout);

// Admin only
router.get("/users", protect, adminOnly, getAllUsers);

module.exports = router;
