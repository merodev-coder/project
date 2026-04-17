const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User.model");
const { generateToken } = require("../utils/jwt");
const { log } = require("../utils/dbLogger");
const logger = require("../utils/logger");
const { sendOtpEmail } = require("../utils/mailer");

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          existingUser.email === email
            ? "Email already registered"
            : "Username already taken",
      });
    }

    // Create user
    const user = await User.create({ username, email, password });

    // Generate JWT
    const token = generateToken(user._id, user.role);

    await log({
      level: "info",
      action: "REGISTER_SUCCESS",
      message: `New user registered: ${username}`,
      userId: user._id,
      req,
    });

    logger.info(`New user registered: ${username} (${email})`);

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    logger.error(`Register error: ${error.message}`);
    res.status(500).json({ success: false, message: "Registration failed" });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email: rawLogin, password } = req.body;
    const loginId = typeof rawLogin === "string" ? rawLogin.trim() : "";

    // Match by email (case-insensitive) or exact username
    let user = await User.findOne({
      email: loginId.toLowerCase(),
    }).select("+password");
    if (!user) {
      user = await User.findOne({ username: loginId }).select("+password");
    }

    if (!user) {
      await log({
        level: "warn",
        action: "LOGIN_FAILED",
        message: `Login attempt with unknown identifier: ${loginId}`,
        req,
      });
      return res
        .status(401)
        .json({ success: false, message: "Invalid email or password" });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await log({
        level: "security",
        action: "LOGIN_FAILED",
        message: `Failed login attempt for user: ${user.email}`,
        userId: user._id,
        req,
      });
      return res
        .status(401)
        .json({ success: false, message: "Invalid email or password" });
    }

    if (!user.isActive) {
      return res
        .status(403)
        .json({ success: false, message: "Account is deactivated" });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id, user.role);

    await log({
      level: "info",
      action: "LOGIN_SUCCESS",
      message: `User logged in: ${user.username}`,
      userId: user._id,
      req,
    });

    logger.info(`User logged in: ${user.username}`);

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        lastLogin: user.lastLogin,
        auditCount: user.auditCount,
        threatCount: user.threatCount,
      },
    });
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({ success: false, message: "Login failed" });
  }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get user" });
  }
};

// @desc    Update current user profile
// @route   PUT /api/auth/me
// @access  Private
const updateMe = async (req, res) => {
  try {
    const { username } = req.body;
    const forbidden = ["password", "role", "isActive", "email"];
    forbidden.forEach((field) => delete req.body[field]);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { username },
      { new: true, runValidators: true }
    );

    res.json({ success: true, message: "Profile updated", user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Update failed" });
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new password are required",
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Current password is incorrect" });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters",
      });
    }

    user.password = newPassword;
    await user.save();

    await log({
      level: "security",
      action: "PASSWORD_CHANGED",
      message: `Password changed for user: ${user.username}`,
      userId: user._id,
      req,
    });

    res.json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Password change failed" });
  }
};

// @desc    Get all users (admin only)
// @route   GET /api/auth/users
// @access  Admin
const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(),
    ]);

    res.json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      users,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to get users" });
  }
};

// @desc    Logout (client-side, but we log it)
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
  await log({
    level: "info",
    action: "LOGOUT",
    message: `User logged out: ${req.user.username}`,
    userId: req.user._id,
    req,
  });
  res.json({ success: true, message: "Logged out successfully" });
};

// @desc    Request password reset OTP
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });

    // Always return 200 to prevent email enumeration attacks
    if (!user) {
      return res.json({
        success: true,
        message: "If an account with that email exists, a reset code has been sent.",
      });
    }

    // Generate cryptographically secure 6-digit OTP
    const otpPlain = crypto.randomInt(100000, 999999).toString();

    // Hash the OTP before storing (treat like a password)
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otpPlain, salt);

    // Save hashed OTP + expiration (10 minutes)
    user.resetOtp = otpHash;
    user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    // Send email via Gmail SMTP
    const sent = await sendOtpEmail(email, otpPlain);
    if (!sent) {
      logger.error(`Failed to send OTP email to ${email}`);
    }

    await log({
      level: "security",
      action: "FORGOT_PASSWORD_OTP_SENT",
      message: `Password reset OTP requested for: ${email}`,
      userId: user._id,
      req,
    });

    res.json({
      success: true,
      message: "If an account with that email exists, a reset code has been sent.",
    });
  } catch (error) {
    logger.error(`Forgot password error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to process request" });
  }
};

// @desc    Verify OTP code
// @route   POST /api/auth/verify-otp
// @access  Public
const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({
      email: email.toLowerCase(),
    }).select("+resetOtp +resetOtpExpires");

    if (!user || !user.resetOtp || !user.resetOtpExpires) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset code",
      });
    }

    // Check expiration
    if (new Date() > user.resetOtpExpires) {
      // Clear expired OTP
      user.resetOtp = undefined;
      user.resetOtpExpires = undefined;
      await user.save({ validateBeforeSave: false });

      return res.status(400).json({
        success: false,
        message: "Reset code has expired. Please request a new one.",
      });
    }

    // Compare hashed OTP
    const isValid = await bcrypt.compare(otp, user.resetOtp);
    if (!isValid) {
      await log({
        level: "security",
        action: "OTP_VERIFY_FAILED",
        message: `Invalid OTP attempt for: ${email}`,
        userId: user._id,
        req,
      });

      return res.status(400).json({
        success: false,
        message: "Invalid reset code",
      });
    }

    await log({
      level: "info",
      action: "OTP_VERIFIED",
      message: `OTP verified successfully for: ${email}`,
      userId: user._id,
      req,
    });

    // OTP is valid — do NOT clear it yet; it is needed for reset-password step
    res.json({
      success: true,
      message: "Code verified successfully",
    });
  } catch (error) {
    logger.error(`Verify OTP error: ${error.message}`);
    res.status(500).json({ success: false, message: "Verification failed" });
  }
};

// @desc    Reset password using verified OTP
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const user = await User.findOne({
      email: email.toLowerCase(),
    }).select("+resetOtp +resetOtpExpires +password");

    if (!user || !user.resetOtp || !user.resetOtpExpires) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset code",
      });
    }

    // Check expiration
    if (new Date() > user.resetOtpExpires) {
      user.resetOtp = undefined;
      user.resetOtpExpires = undefined;
      await user.save({ validateBeforeSave: false });

      return res.status(400).json({
        success: false,
        message: "Reset code has expired. Please request a new one.",
      });
    }

    // Verify OTP one more time
    const isValid = await bcrypt.compare(otp, user.resetOtp);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid reset code",
      });
    }

    // Set new password (pre-save hook will hash it)
    user.password = newPassword;

    // Clear OTP — single use
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;

    await user.save();

    await log({
      level: "security",
      action: "PASSWORD_RESET_SUCCESS",
      message: `Password reset completed for: ${email}`,
      userId: user._id,
      req,
    });

    logger.info(`Password reset completed for: ${email}`);

    res.json({
      success: true,
      message: "Password has been reset successfully. You can now log in.",
    });
  } catch (error) {
    logger.error(`Reset password error: ${error.message}`);
    res.status(500).json({ success: false, message: "Password reset failed" });
  }
};

module.exports = {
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
};
