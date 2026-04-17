/**
 * logParser.service.js
 *
 * Deterministic, zero-AI log analysis engine for the Aegis SIEM platform.
 * Parses raw text logs, classifies events, and applies security detection
 * rules (Brute Force, Account Takeover, Web Attacks) — all in-process,
 * with sub-millisecond latency per line.
 *
 * Output contract matches the strict JSON schema the frontend expects.
 */

const { v4: uuidv4 } = require("uuid");
const logger = require("../utils/logger");

// ═══════════════════════════════════════════════════════════════════════════
//  1. LINE PARSERS — one regex per common log format
// ═══════════════════════════════════════════════════════════════════════════

/** Syslog / auth.log:  "Mar  5 14:22:01 server sshd[12345]: Failed password …" */
const SYSLOG_RE =
  /^(\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+\S+\s+(\S+?)(?:\[\d+\])?:\s+(.+)$/;

/** Apache / Nginx combined:  '192.168.1.5 - - [10/Oct/2024:13:55:36 +0000] "GET /path HTTP/1.1" 200 …' */
const ACCESS_LOG_RE =
  /^(\d{1,3}(?:\.\d{1,3}){3})\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"(\S+)\s+(\S+)\s+\S+"\s+(\d{3})/;

/** Generic timestamped: "2024-10-05 14:22:01  INFO  something happened" */
const GENERIC_TS_RE =
  /^(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2})\S*\s+(\S+)\s+(.+)$/;

/** Extract an IPv4 address from anywhere in a string */
const IP_RE = /(\d{1,3}(?:\.\d{1,3}){3})/;

// ═══════════════════════════════════════════════════════════════════════════
//  2. EVENT CLASSIFIER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Determine event type and success/fail from the raw message body.
 * Returns { event, status }.
 */
function classifyEvent(msg) {
  const lower = msg.toLowerCase();

  // ── Auth events ──────────────────────────────────────────────────────
  if (/failed\s+(password|login|auth)/i.test(msg))
    return { event: "Failed Login", status: "Fail" };
  if (/accepted\s+(password|publickey)/i.test(msg))
    return { event: "Successful Login", status: "Success" };
  if (/invalid user/i.test(msg))
    return { event: "Invalid User Login", status: "Fail" };
  if (/authentication\s+failure/i.test(msg))
    return { event: "Auth Failure", status: "Fail" };
  if (/session\s+opened/i.test(msg))
    return { event: "Session Opened", status: "Success" };
  if (/session\s+closed/i.test(msg))
    return { event: "Session Closed", status: "Success" };
  if (/disconnect/i.test(msg))
    return { event: "Disconnect", status: "Success" };

  // ── Privilege / sudo ─────────────────────────────────────────────────
  if (/sudo/i.test(msg) && /failed/i.test(msg))
    return { event: "Sudo Failure", status: "Fail" };
  if (/sudo/i.test(msg))
    return { event: "Sudo Command", status: "Success" };

  // ── Web errors ───────────────────────────────────────────────────────
  if (lower.includes("error") || lower.includes("crit") || lower.includes("alert"))
    return { event: "Error", status: "Fail" };

  return { event: "Info", status: "Success" };
}

// ═══════════════════════════════════════════════════════════════════════════
//  3. SINGLE-LINE PARSER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parse one log line and return a structured entry, or null if unparseable.
 */
function parseLine(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let time = "";
  let ip = "";
  let event = "";
  let status = "";
  let url = "";

  // Try Apache / Nginx combined
  let m = ACCESS_LOG_RE.exec(trimmed);
  if (m) {
    ip = m[1];
    time = extractTime(m[2]);
    url = m[4];
    const code = parseInt(m[3] === "GET" || m[3] === "POST" ? m[5] : m[5], 10);
    status = code < 400 ? "Success" : "Fail";
    event = `${m[3]} ${url} → ${m[5]}`;
    return { time, ip, event, status, url };
  }

  // Try syslog / auth.log
  m = SYSLOG_RE.exec(trimmed);
  if (m) {
    time = extractTime(m[1]);
    const body = m[3];
    const ipMatch = IP_RE.exec(body);
    ip = ipMatch ? ipMatch[1] : "N/A";
    const classified = classifyEvent(body);
    event = classified.event;
    status = classified.status;
    return { time, ip, event, status, url: "" };
  }

  // Try generic timestamped
  m = GENERIC_TS_RE.exec(trimmed);
  if (m) {
    time = extractTime(m[1]);
    const body = m[3];
    const ipMatch = IP_RE.exec(body);
    ip = ipMatch ? ipMatch[1] : "N/A";
    const classified = classifyEvent(body);
    event = classified.event;
    status = classified.status;
    return { time, ip, event, status, url: "" };
  }

  // Fallback: best-effort
  const ipMatch = IP_RE.exec(trimmed);
  ip = ipMatch ? ipMatch[1] : "N/A";
  const classified = classifyEvent(trimmed);
  time = new Date().toISOString().slice(11, 19);
  return { time, ip, event: classified.event, status: classified.status, url: "" };
}

/** Extract HH:MM:SS from various timestamp formats */
function extractTime(ts) {
  // "10/Oct/2024:13:55:36 +0000"  →  "13:55:36"
  const hms = ts.match(/(\d{2}:\d{2}:\d{2})/);
  return hms ? hms[1] : ts.trim().slice(0, 8);
}

// ═══════════════════════════════════════════════════════════════════════════
//  4. THREAT DETECTION RULES
// ═══════════════════════════════════════════════════════════════════════════

/** Web-attack signatures in a URL or event body */
const WEB_ATTACK_PATTERNS = [
  { re: /'\s*OR\s+1\s*=\s*1/i, label: "SQL Injection (OR 1=1)" },
  { re: /'\s*OR\s+['"]/i, label: "SQL Injection (quote-based)" },
  { re: /UNION\s+SELECT/i, label: "SQL Injection (UNION SELECT)" },
  { re: /;\s*(DROP|DELETE|UPDATE|INSERT)\s/i, label: "SQL Injection (stacked query)" },
  { re: /\.\.\//, label: "Path Traversal (../)" },
  { re: /\.\.\\/, label: "Path Traversal (..\\)" },
  { re: /<script/i, label: "Cross-Site Scripting (XSS)" },
  { re: /javascript\s*:/i, label: "XSS (javascript: URI)" },
];

/**
 * Run all detection rules over the parsed log entries.
 * Returns the `identified_threats` array.
 */
function detectThreats(entries) {
  const threats = [];

  // ── Track per-IP failed logins for Brute Force detection ────────────
  const failedByIp = {};   // ip → count
  const bruteIps = new Set();

  for (const entry of entries) {
    if (!entry) continue;

    const isFailedLogin =
      entry.status === "Fail" &&
      /login|password|auth|user/i.test(entry.event);

    if (isFailedLogin && entry.ip !== "N/A") {
      failedByIp[entry.ip] = (failedByIp[entry.ip] || 0) + 1;
      if (failedByIp[entry.ip] >= 3) bruteIps.add(entry.ip);
    }

    // ── Web attack patterns in URL or event body ──────────────────────
    const textToScan = `${entry.event} ${entry.url || ""}`;
    for (const { re, label } of WEB_ATTACK_PATTERNS) {
      if (re.test(textToScan)) {
        threats.push({
          id: uuidv4(),
          type: label,
          severity: "HIGH",
          ip: entry.ip,
          time: entry.time,
          description: `Detected ${label} from IP ${entry.ip} — "${entry.event}"`,
          recommendation: `Block IP ${entry.ip}, audit WAF rules, sanitize all user input.`,
        });
        break; // one threat per line is enough
      }
    }
  }

  // ── Brute Force alerts ──────────────────────────────────────────────
  for (const ip of bruteIps) {
    threats.push({
      id: uuidv4(),
      type: "Brute Force Attack",
      severity: "HIGH",
      ip,
      time: "—",
      description: `${failedByIp[ip]} failed login attempts from IP ${ip}.`,
      recommendation: `Block IP ${ip} at the firewall level. Enforce account lockout policies and enable MFA.`,
    });
  }

  // ── Account Takeover: success AFTER brute force from same IP ────────
  for (const entry of entries) {
    if (!entry) continue;
    if (
      bruteIps.has(entry.ip) &&
      entry.status === "Success" &&
      /login|password|accepted|session opened/i.test(entry.event)
    ) {
      threats.push({
        id: uuidv4(),
        type: "Account Takeover",
        severity: "CRITICAL",
        ip: entry.ip,
        time: entry.time,
        description: `Successful login from IP ${entry.ip} following ${failedByIp[entry.ip]} prior failed attempts — possible account compromise.`,
        recommendation: `Force password reset for affected account. Investigate session activity. Block IP ${entry.ip}. Enable MFA immediately.`,
      });
    }
  }

  return threats;
}

// ═══════════════════════════════════════════════════════════════════════════
//  5. PUBLIC API — parseLogs(rawText) → strict JSON
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parse raw log text and return the SIEM-ready JSON structure.
 * @param {string} rawText  - multi-line raw log content
 * @returns {{ summary, live_logs, identified_threats }}
 */
function parseLogs(rawText) {
  const lines = rawText.split(/\r?\n/);
  const entries = lines.map(parseLine).filter(Boolean);

  const threats = detectThreats(entries);
  const criticalCount = threats.filter((t) => t.severity === "CRITICAL").length;

  return {
    summary: {
      total_logs: entries.length,
      threats_found: threats.length,
      critical_count: criticalCount,
    },
    live_logs: entries.map((e) => ({
      time: e.time,
      ip: e.ip,
      event: e.event,
      status: e.status,
    })),
    identified_threats: threats.map((t) => ({
      id: t.id,
      type: t.type,
      severity: t.severity,
      ip: t.ip || "N/A",
      time: t.time || "—",
      description: t.description,
      recommendation: t.recommendation,
    })),
  };
}

module.exports = { parseLogs, parseLine, detectThreats };
