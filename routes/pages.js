const express = require("express");
const mongoose = require("mongoose");
const Url = require("../models/Url");
const { requirePageAuth } = require("../middleware/auth");
const { buildBaseUrl, createShortUrl } = require("../utils/urlService");

const router = express.Router();

router.get("/", (req, res) => {
  if (req.user) {
    return res.redirect("/dashboard");
  }
  return res.render("index", { title: "ShortLink · URL Shortener" });
});

router.get("/login", (req, res) => {
  if (req.user) return res.redirect("/dashboard");
  return res.render("login", {
    title: "Sign In · ShortLink",
    error: null,
    values: { email: "" },
  });
});

router.get("/register", (req, res) => {
  if (req.user) return res.redirect("/dashboard");
  return res.render("register", {
    title: "Create Account · ShortLink",
    error: null,
    values: { name: "", email: "" },
  });
});

router.get("/dashboard", requirePageAuth, async (req, res) => {
  const urls = await Url.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean();
  const baseUrl = buildBaseUrl(req);
  const totalClicks = urls.reduce((sum, item) => sum + (item.totalClicks || 0), 0);

  return res.render("dashboard", {
    title: "Dashboard · ShortLink",
    urls,
    baseUrl,
    totalClicks,
    error: null,
    formValues: { originalUrl: "", customAlias: "" },
  });
});

router.post("/urls", requirePageAuth, async (req, res) => {
  try {
    await createShortUrl({
      originalUrl: req.body?.originalUrl,
      customAlias: req.body?.customAlias,
      ownerId: req.user.id,
    });
    return res.redirect("/dashboard");
  } catch (err) {
    const urls = await Url.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean();
    const baseUrl = buildBaseUrl(req);
    const totalClicks = urls.reduce((sum, item) => sum + (item.totalClicks || 0), 0);

    return res.status(err.statusCode || 400).render("dashboard", {
      title: "Dashboard · ShortLink",
      urls,
      baseUrl,
      totalClicks,
      error: err.message,
      formValues: {
        originalUrl: req.body?.originalUrl || "",
        customAlias: req.body?.customAlias || "",
      },
    });
  }
});

router.get("/links/:id", requirePageAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).render("not-found", { title: "Not Found · ShortLink", code: req.params.id });
  }
  const urlDoc = await Url.findById(req.params.id).lean();
  if (!urlDoc || urlDoc.owner.toString() !== req.user.id) {
    return res.status(404).render("not-found", { title: "Not Found · ShortLink", code: req.params.id });
  }

  return res.render("analytics", {
    title: `Analytics /${urlDoc.shortCode} · ShortLink`,
    link: urlDoc,
    baseUrl: buildBaseUrl(req),
    visits: [...(urlDoc.visitHistory || [])].reverse(),
  });
});

router.post("/urls/:id/delete", requirePageAuth, async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) {
    await Url.deleteOne({ _id: req.params.id, owner: req.user.id });
  }
  return res.redirect("/dashboard");
});

// Real-time redirection route (must stay last)
router.get("/:shortCode", async (req, res) => {
  const code = (req.params.shortCode || "").trim();
  const referrer = (req.get("referer") || "Direct").slice(0, 300);
  const userAgent = (req.get("user-agent") || "Unknown").slice(0, 300);

  const updated = await Url.findOneAndUpdate(
    { shortCode: code },
    {
      $inc: { totalClicks: 1 },
      $push: {
        visitHistory: {
          $each: [{ timestamp: new Date(), referrer, userAgent }],
          $slice: -100,
        },
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    return res.status(404).render("not-found", {
      title: "Link Not Found · ShortLink",
      code,
    });
  }

  return res.redirect(302, updated.originalUrl);
});

module.exports = router;
