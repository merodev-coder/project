const axios = require("axios");
const logger = require("../utils/logger");

const OLLAMA_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL || "llama3";

// ─── System Prompts ─────────────────────────────────────────────────────────

const CODE_ANALYSIS_PROMPT = `You are an expert cybersecurity code auditor. Analyze the provided code for security vulnerabilities.

CRITICAL INSTRUCTIONS:
- Respond ONLY with valid JSON. No markdown, no explanation outside JSON.
- Classify threats as: "critical", "high", "medium", "low", or "info"
- Return this exact structure:

{
  "threats": [
    {
      "id": "unique_id",
      "title": "Vulnerability name",
      "description": "Clear description of the vulnerability",
      "severity": "critical|high|medium|low|info",
      "line": 0,
      "file": "filename if identifiable",
      "category": "SQL Injection|XSS|Buffer Overflow|etc",
      "suggestion": "How to fix this vulnerability",
      "cwe": "CWE-XXX",
      "cvss": 0.0
    }
  ],
  "summary": {
    "totalThreats": 0,
    "riskScore": 0,
    "recommendation": "Overall security recommendation"
  }
}

If no threats found, return {"threats": [], "summary": {"totalThreats": 0, "riskScore": 0, "recommendation": "Code appears secure"}}`;

const LOG_ANALYSIS_PROMPT = `You are an expert cybersecurity analyst specializing in log analysis and intrusion detection.

Analyze the provided logs for:
- Authentication failures / brute force attempts
- Privilege escalation attempts
- Suspicious network activity
- Malware indicators
- Data exfiltration signs
- SQL injection / web attack patterns

CRITICAL INSTRUCTIONS:
- Respond ONLY with valid JSON. No text outside JSON.
- Return this exact structure:

{
  "threats": [
    {
      "id": "unique_id",
      "title": "Threat name",
      "description": "What was detected in the logs",
      "severity": "critical|high|medium|low|info",
      "line": 0,
      "category": "Brute Force|SQL Injection|Privilege Escalation|etc",
      "suggestion": "Recommended response/mitigation",
      "cwe": "CWE-XXX if applicable",
      "cvss": 0.0
    }
  ],
  "summary": {
    "totalThreats": 0,
    "riskScore": 0,
    "recommendation": "Overall assessment"
  }
}`;

const CHAT_SYSTEM_PROMPT = `You are Aegis, an expert AI cybersecurity assistant. You help with:
- Security code reviews
- Vulnerability analysis and remediation
- Threat intelligence
- Security best practices
- Incident response guidance
- CVE explanations

Be precise, technical, and security-focused. When discussing vulnerabilities, always include severity, impact, and remediation steps.`;

// ─── Core Ollama Call ────────────────────────────────────────────────────────

const callOllama = async (systemPrompt, userMessage, streaming = false) => {
  const startTime = Date.now();
  try {
    const response = await axios.post(
      `${OLLAMA_URL}/api/chat`,
      {
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        stream: false,
        options: {
          temperature: 0.1, // Low temperature for more deterministic security analysis
          num_predict: 4096,
        },
      },
      {
        timeout: 120000, // 2 minutes timeout for analysis
      }
    );

    const duration = Date.now() - startTime;
    logger.info(`Ollama call completed in ${duration}ms`);

    return {
      content: response.data.message.content,
      duration,
      model: response.data.model,
    };
  } catch (error) {
    if (error.code === "ECONNREFUSED") {
      throw new Error("Ollama is not running. Please start Ollama first.");
    }
    if (error.code === "ECONNABORTED") {
      throw new Error("Ollama request timed out. Try with smaller input.");
    }
    logger.error(`Ollama error: ${error.message}`);
    throw new Error(`AI service error: ${error.message}`);
  }
};

// ─── JSON Extractor ──────────────────────────────────────────────────────────

const extractJSON = (rawText) => {
  try {
    // Direct parse first
    return JSON.parse(rawText);
  } catch (_) {
    // Try to find JSON block in the response
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (_) {}
    }

    // Try to extract from markdown code blocks
    const codeBlock = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlock) {
      try {
        return JSON.parse(codeBlock[1]);
      } catch (_) {}
    }

    logger.error("Failed to extract JSON from AI response");
    return null;
  }
};

// ─── Public Service Methods ──────────────────────────────────────────────────

const analyzeCode = async (code, language = "unknown") => {
  const userMessage = `Analyze this ${language} code for security vulnerabilities:\n\n\`\`\`${language}\n${code}\n\`\`\``;
  const result = await callOllama(CODE_ANALYSIS_PROMPT, userMessage);
  const parsed = extractJSON(result.content);

  if (!parsed) {
    throw new Error("AI returned invalid response format");
  }

  return {
    ...parsed,
    rawResponse: result.content,
    processingTime: result.duration,
    model: result.model,
  };
};

const analyzeLogs = async (logs) => {
  const userMessage = `Analyze these system/application logs for security threats:\n\n${logs}`;
  const result = await callOllama(LOG_ANALYSIS_PROMPT, userMessage);
  const parsed = extractJSON(result.content);

  if (!parsed) {
    throw new Error("AI returned invalid response format");
  }

  return {
    ...parsed,
    rawResponse: result.content,
    processingTime: result.duration,
    model: result.model,
  };
};

const chat = async (messages) => {
  // Build full conversation for Ollama
  const ollamaMessages = [
    { role: "system", content: CHAT_SYSTEM_PROMPT },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  try {
    const response = await axios.post(
      `${OLLAMA_URL}/api/chat`,
      {
        model: MODEL,
        messages: ollamaMessages,
        stream: false,
        options: { temperature: 0.7, num_predict: 2048 },
      },
      { timeout: 90000 }
    );

    return {
      content: response.data.message.content,
      model: response.data.model,
    };
  } catch (error) {
    if (error.code === "ECONNREFUSED") {
      throw new Error("Ollama is not running. Please start Ollama first.");
    }
    throw new Error(`Chat AI error: ${error.message}`);
  }
};

const checkOllamaStatus = async () => {
  try {
    const res = await axios.get(`${OLLAMA_URL}/api/tags`, { timeout: 5000 });
    const models = res.data.models || [];
    return {
      online: true,
      models: models.map((m) => m.name),
      activeModel: MODEL,
    };
  } catch (_) {
    return { online: false, models: [], activeModel: MODEL };
  }
};

// ─── Streaming Chat ─────────────────────────────────────────────────────────

/**
 * Call Ollama /api/chat with stream: true.
 * Returns an axios response whose `data` is a Node.js ReadableStream.
 * Each chunk from Ollama is a JSON line: {"message":{"role":"assistant","content":"token"},"done":false}
 */
const chatStream = async (messages) => {
  const ollamaMessages = [
    { role: "system", content: CHAT_SYSTEM_PROMPT },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  try {
    const response = await axios.post(
      `${OLLAMA_URL}/api/chat`,
      {
        model: MODEL,
        messages: ollamaMessages,
        stream: true,
        options: {
          temperature: 0.7,
          num_predict: 2048,
        },
        keep_alive: "5m",
      },
      {
        responseType: "stream",
        timeout: 120000,
      }
    );

    return response;
  } catch (error) {
    if (error.code === "ECONNREFUSED") {
      throw new Error("Ollama is not running. Please start Ollama first.");
    }
    if (error.code === "ECONNABORTED") {
      throw new Error("Ollama request timed out. Try with smaller input.");
    }
    logger.error(`Ollama stream error: ${error.message}`);
    throw new Error(`AI stream error: ${error.message}`);
  }
};

module.exports = { analyzeCode, analyzeLogs, chat, chatStream, checkOllamaStatus };
