require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("path");

const { connectDatabase } = require("./config/db");
const { attachUserIfPresent } = require("./middleware/auth");
const authRoutes = require("./routes/auth");
const urlApiRoutes = require("./routes/url");
const pageRoutes = require("./routes/pages");

function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, "public")));
  app.use(attachUserIfPresent);

  app.get("/health", (req, res) => {
    res.json({ ok: true });
  });

  app.use(authRoutes);
  app.use(urlApiRoutes);
  app.use(pageRoutes);

  return app;
}

async function start() {
  const port = Number(process.env.PORT) || 3002;
  const mongoUri = process.env.MONGODB_URI;
  await connectDatabase(mongoUri);
  const app = createApp();
  app.listen(port, () => {
    console.log(`ShortLink URL Shortener running on http://localhost:${port}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
}

module.exports = { createApp };
