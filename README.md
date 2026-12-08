# ShortLink — URL Shortener Web Application

A full-stack URL shortener built with **Node.js**, **Express.js**, **MongoDB (Mongoose ODM)**, **JWT authentication**, and **server-rendered EJS views**. Authenticated users can shorten URLs with Base62 codes or custom aliases, manage only their own links, inspect per-link click analytics, and handle real-time HTTP `302` redirects.

## Live Demo

- **Live App:** [https://url-shortener-tmzs.onrender.com/](https://url-shortener-tmzs.onrender.com/) *(Free Render instance may take ~30s to wake after inactivity)*

## Application Preview

![ShortLink Dashboard Preview](assets/url_shortener_demo.png)

## Features

- **JWT Authentication (`bcryptjs` + `jsonwebtoken`):** Supports user registration/login via HTTP-only cookies (for EJS views) and `Authorization: Bearer <token>` headers (for REST API routes).
- **Ownership Enforcement:** Users can create, inspect analytics, and delete only their own shortened URLs (`403 Forbidden` on cross-user access).
- **Base62 Short Codes & Custom Aliases:** Cryptographically random 7-character Base62 codes (`crypto.randomBytes`) with optional custom aliases and reserved-route protection.
- **Real-Time Redirection & Analytics (`GET /:shortCode`):** Atomically increments `totalClicks` and appends bounded visit metadata (UTC timestamp, referrer, user-agent) via Mongoose `findOneAndUpdate`.
- **Responsive Light-Mode EJS Views:** Server-rendered dashboard, per-link analytics view, login/register pages, and one-click copy-to-clipboard buttons.

## Architecture

```text
Browser / API Client
   │
   ├── SSR Pages (/, /login, /register, /dashboard, /links/:id)
   ├── Auth Routes (/auth/*, /api/auth/*)  ──► bcryptjs + JWT (Cookie / Bearer)
   ├── Protected URL API (/api/urls, /api/urls/:id/analytics, DELETE /api/urls/:id)
   └── Redirect Route (GET /:shortCode)
             │
             ▼
       Express + Mongoose ODM
             │
             ▼
       MongoDB (users & urls collections)
```

## Technologies Used

- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose ODM
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser`
- **Frontend:** EJS (Embedded JavaScript templates), CSS3, Vanilla JavaScript
- **Testing:** Node HTTP integration tests + `mongodb-memory-server`

## Project Structure

```text
url-shortener/
├── assets/
│   └── url_shortener_demo.png
├── config/
│   └── db.js
├── middleware/
│   └── auth.js
├── models/
│   ├── Url.js
│   └── User.js
├── public/
│   ├── main.js
│   └── styles.css
├── routes/
│   ├── auth.js
│   ├── pages.js
│   └── url.js
├── tests/
│   └── app.test.js
├── utils/
│   ├── shortCode.js
│   └── urlService.js
├── views/
│   ├── partials/
│   │   ├── footer.ejs
│   │   └── header.ejs
│   ├── analytics.ejs
│   ├── dashboard.ejs
│   ├── index.ejs
│   ├── login.ejs
│   ├── not-found.ejs
│   └── register.ejs
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

## Local Setup & Testing

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in `MONGODB_URI` (MongoDB Atlas or local MongoDB) and `JWT_SECRET` (at least 16 characters).

3. **Run the automated integration test suite (uses `mongodb-memory-server`):**
   ```bash
   npm test
   ```

4. **Start the server:**
   ```bash
   npm start
   ```

## Deployment (Render + MongoDB Atlas Free Tier)

1. Create a free **M0 Sandbox** cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, allow network access (`0.0.0.0/0`), and copy the connection string (`MONGODB_URI`).
2. On [Render](https://dashboard.render.com), create a **New Web Service** connected to `swathi-12-S/url-shortener`:
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:** `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`

## Known Limitations

- Stores the latest 100 visit log entries per link (`$slice: -100`) inside the `Url` document alongside the exact `totalClicks` counter to avoid unbounded document growth.
- Does not include email verification or password reset flows yet.
