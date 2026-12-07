const express = require("express");
const mongoose = require("mongoose");
const Url = require("../models/Url");
const { requireApiAuth } = require("../middleware/auth");
const { buildBaseUrl, createShortUrl } = require("../utils/urlService");

const router = express.Router();

router.use("/api/urls", requireApiAuth);

router.get("/api/urls", async (req, res) => {
  const urls = await Url.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean();
  const baseUrl = buildBaseUrl(req);
  res.json({
    urls: urls.map((u) => ({
      id: u._id.toString(),
      originalUrl: u.originalUrl,
      shortCode: u.shortCode,
      shortUrl: `${baseUrl}/${u.shortCode}`,
      totalClicks: u.totalClicks,
      createdAt: u.createdAt,
    })),
  });
});

router.post("/api/urls", async (req, res) => {
  try {
    const created = await createShortUrl({
      originalUrl: req.body?.originalUrl,
      customAlias: req.body?.customAlias,
      ownerId: req.user.id,
    });
    const baseUrl = buildBaseUrl(req);
    return res.status(201).json({
      url: {
        id: created._id.toString(),
        originalUrl: created.originalUrl,
        shortCode: created.shortCode,
        shortUrl: `${baseUrl}/${created.shortCode}`,
        totalClicks: created.totalClicks,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.get("/api/urls/:id/analytics", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid URL ID." });
  }
  const urlDoc = await Url.findById(req.params.id).lean();
  if (!urlDoc) {
    return res.status(404).json({ error: "Short link not found." });
  }
  if (urlDoc.owner.toString() !== req.user.id) {
    return res.status(403).json({ error: "Access denied. You do not own this link." });
  }

  const baseUrl = buildBaseUrl(req);
  return res.json({
    analytics: {
      id: urlDoc._id.toString(),
      originalUrl: urlDoc.originalUrl,
      shortCode: urlDoc.shortCode,
      shortUrl: `${baseUrl}/${urlDoc.shortCode}`,
      totalClicks: urlDoc.totalClicks,
      createdAt: urlDoc.createdAt,
      visitHistory: [...urlDoc.visitHistory].reverse(),
    },
  });
});

router.delete("/api/urls/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid URL ID." });
  }
  const urlDoc = await Url.findById(req.params.id);
  if (!urlDoc) {
    return res.status(404).json({ error: "Short link not found." });
  }
  if (urlDoc.owner.toString() !== req.user.id) {
    return res.status(403).json({ error: "Access denied. You do not own this link." });
  }

  await urlDoc.deleteOne();
  return res.json({ ok: true });
});

module.exports = router;
