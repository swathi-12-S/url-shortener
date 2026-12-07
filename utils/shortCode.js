const crypto = require("crypto");

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const RESERVED_CODES = new Set([
  "api",
  "auth",
  "dashboard",
  "health",
  "links",
  "login",
  "logout",
  "register",
  "styles.css",
  "main.js",
  "urls",
  "favicon.ico",
]);

function generateShortCode(length = 7) {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += BASE62[bytes[i] % BASE62.length];
  }
  return RESERVED_CODES.has(code.toLowerCase()) ? generateShortCode(length) : code;
}

function validateHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function validateCustomAlias(rawAlias) {
  if (!rawAlias || typeof rawAlias !== "string") return { valid: true, value: null };
  const cleaned = rawAlias.trim();
  if (!cleaned) return { valid: true, value: null };

  if (!/^[a-zA-Z0-9_-]{3,24}$/.test(cleaned)) {
    return {
      valid: false,
      error: "Custom alias must be 3-24 characters (letters, numbers, '-' or '_').",
    };
  }
  if (RESERVED_CODES.has(cleaned.toLowerCase())) {
    return { valid: false, error: "That alias is reserved. Please choose another." };
  }
  return { valid: true, value: cleaned };
}

module.exports = {
  generateShortCode,
  validateHttpUrl,
  validateCustomAlias,
};
