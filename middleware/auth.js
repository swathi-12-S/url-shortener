const jwt = require("jsonwebtoken");

const COOKIE_NAME = "shortlink_token";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set (minimum 16 characters) in production.");
  }
  return "dev_only_fallback_secret_change_me";
}

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

function extractToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }
  return null;
}

function verifyToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getJwtSecret());
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
  } catch {
    return null;
  }
}

function attachUserIfPresent(req, res, next) {
  const user = verifyToken(extractToken(req));
  req.user = user;
  res.locals.currentUser = user;
  next();
}

function requirePageAuth(req, res, next) {
  if (!req.user) {
    return res.redirect("/login");
  }
  return next();
}

function requireApiAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required. Provide a valid JWT token." });
  }
  return next();
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

module.exports = {
  COOKIE_NAME,
  signAuthToken,
  attachUserIfPresent,
  requirePageAuth,
  requireApiAuth,
  setAuthCookie,
  clearAuthCookie,
};
