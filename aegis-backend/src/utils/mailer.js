const nodemailer = require("nodemailer");
const logger = require("./logger");

/**
 * Create a reusable Gmail SMTP transporter.
 * Uses App Password authentication — NEVER your real Google password.
 *
 * Setup:
 * 1. Enable 2-Step Verification: https://myaccount.google.com/security
 * 2. Generate App Password:      https://myaccount.google.com/apppasswords
 * 3. Set EMAIL_USER and EMAIL_PASS in .env
 */
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Verify connection on startup (non-blocking)
transporter.verify().then(() => {
  logger.info("Nodemailer: Gmail SMTP connection verified");
}).catch((err) => {
  logger.error(`Nodemailer: Gmail SMTP verification failed — ${err.message}`);
});

/**
 * Send a 6-digit OTP email via Gmail SMTP.
 * @param {string} to    — recipient email
 * @param {string} otp   — the plain-text 6-digit code
 * @returns {Promise<boolean>}
 */
const sendOtpEmail = async (to, otp) => {
  const mailOptions = {
    from: `"Aegis AI Security" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Aegis AI — Your Password Reset Code",
    text: `Your one-time password reset code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, please ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0a0a0c;border-radius:16px;border:1px solid rgba(255,255,255,0.08);">
        <div style="text-align:center;margin-bottom:24px;">
          <h1 style="color:#00d4c3;margin:0;font-size:28px;">Aegis AI</h1>
          <p style="color:#6b7280;font-size:12px;margin-top:4px;text-transform:uppercase;letter-spacing:2px;">Security Platform</p>
        </div>
        <div style="background:#111318;border-radius:12px;padding:24px;text-align:center;border:1px solid rgba(255,255,255,0.05);">
          <p style="color:#e5e7eb;font-size:14px;margin:0 0 16px 0;">Your password reset code:</p>
          <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#00d4c3;padding:16px 0;">${otp}</div>
          <p style="color:#6b7280;font-size:12px;margin:16px 0 0 0;">This code expires in <strong style="color:#ff3b30;">10 minutes</strong>.</p>
        </div>
        <p style="color:#4b5563;font-size:11px;text-align:center;margin-top:20px;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info(`OTP email sent to ${to} (messageId: ${info.messageId})`);
    return true;
  } catch (error) {
    logger.error(`Nodemailer error sending to ${to}: ${error.message}`);
    return false;
  }
};

module.exports = { sendOtpEmail };
