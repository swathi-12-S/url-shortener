const Url = require("../models/Url");
const {
  generateShortCode,
  validateCustomAlias,
  validateHttpUrl,
} = require("./shortCode");

function buildBaseUrl(req) {
  const configured = (process.env.BASE_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  return `${req.protocol}://${req.get("host")}`;
}

async function createShortUrl({ originalUrl, customAlias, ownerId }) {
  const validUrl = validateHttpUrl(originalUrl);
  if (!validUrl) {
    const err = new Error("Enter a valid URL starting with http:// or https://");
    err.statusCode = 400;
    throw err;
  }

  const aliasCheck = validateCustomAlias(customAlias);
  if (!aliasCheck.valid) {
    const err = new Error(aliasCheck.error);
    err.statusCode = 400;
    throw err;
  }

  let shortCode = aliasCheck.value;
  if (shortCode) {
    const exists = await Url.exists({ shortCode });
    if (exists) {
      const err = new Error(`Custom alias '${shortCode}' is already in use.`);
      err.statusCode = 409;
      throw err;
    }
  } else {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = generateShortCode(7);
      const exists = await Url.exists({ shortCode: candidate });
      if (!exists) {
        shortCode = candidate;
        break;
      }
    }
    if (!shortCode) {
      const err = new Error("Could not allocate a unique short code. Please retry.");
      err.statusCode = 500;
      throw err;
    }
  }

  return Url.create({
    originalUrl: validUrl,
    shortCode,
    owner: ownerId,
  });
}

module.exports = {
  buildBaseUrl,
  createShortUrl,
};
