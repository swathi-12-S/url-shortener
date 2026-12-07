const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} = require("../middleware/auth");

const router = express.Router();

async function registerUser({ name, email, password }) {
  const cleanName = (name || "").trim();
  const cleanEmail = (email || "").trim().toLowerCase();
  const rawPassword = password || "";

  if (cleanName.length < 2) {
    const err = new Error("Name must be at least 2 characters.");
    err.statusCode = 400;
    throw err;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    const err = new Error("Please provide a valid email address.");
    err.statusCode = 400;
    throw err;
  }
  if (rawPassword.length < 6) {
    const err = new Error("Password must be at least 6 characters.");
    err.statusCode = 400;
    throw err;
  }

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    const err = new Error("An account with this email already exists.");
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(rawPassword, 10);
  return User.create({ name: cleanName, email: cleanEmail, passwordHash });
}

async function authenticateUser({ email, password }) {
  const cleanEmail = (email || "").trim().toLowerCase();
  const rawPassword = password || "";

  const user = await User.findOne({ email: cleanEmail });
  if (!user) {
    const err = new Error("Invalid email or password.");
    err.statusCode = 401;
    throw err;
  }

  const matched = await bcrypt.compare(rawPassword, user.passwordHash);
  if (!matched) {
    const err = new Error("Invalid email or password.");
    err.statusCode = 401;
    throw err;
  }
  return user;
}

// Browser form endpoints
router.post("/auth/register", async (req, res) => {
  try {
    const user = await registerUser(req.body);
    const token = signAuthToken(user);
    setAuthCookie(res, token);
    return res.redirect("/dashboard");
  } catch (err) {
    return res.status(err.statusCode || 400).render("register", {
      title: "Create Account · ShortLink",
      error: err.message,
      values: { name: req.body?.name || "", email: req.body?.email || "" },
    });
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const user = await authenticateUser(req.body);
    const token = signAuthToken(user);
    setAuthCookie(res, token);
    return res.redirect("/dashboard");
  } catch (err) {
    return res.status(err.statusCode || 401).render("login", {
      title: "Sign In · ShortLink",
      error: err.message,
      values: { email: req.body?.email || "" },
    });
  }
});

router.post("/auth/logout", (req, res) => {
  clearAuthCookie(res);
  return res.redirect("/login");
});

// REST JSON API endpoints
router.post("/api/auth/register", async (req, res) => {
  try {
    const user = await registerUser(req.body || {});
    const token = signAuthToken(user);
    return res.status(201).json({
      token,
      user: { id: user._id.toString(), name: user.name, email: user.email },
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post("/api/auth/login", async (req, res) => {
  try {
    const user = await authenticateUser(req.body || {});
    const token = signAuthToken(user);
    return res.json({
      token,
      user: { id: user._id.toString(), name: user.name, email: user.email },
    });
  } catch (err) {
    return res.status(err.statusCode || 401).json({ error: err.message });
  }
});

module.exports = router;
