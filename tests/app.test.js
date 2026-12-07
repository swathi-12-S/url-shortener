const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../server");

function request(port, method, urlPath, { body, token, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(payload);
    }
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (cookie) headers["Cookie"] = cookie;

    const req = http.request(
      { hostname: "127.0.0.1", port, path: urlPath, method, headers },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch {
            // HTML response
          }
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    // 1. Public EJS landing & auth pages
    const home = await request(port, "GET", "/");
    assert.strictEqual(home.status, 200);
    assert.ok(home.body.includes("ShortLink"));

    // 2. Unauthenticated API access must fail with 401
    const unauth = await request(port, "GET", "/api/urls");
    assert.strictEqual(unauth.status, 401);

    // 3. Register User A & User B
    const regA = await request(port, "POST", "/api/auth/register", {
      body: { name: "Alice", email: "alice@example.com", password: "password123" },
    });
    assert.strictEqual(regA.status, 201);
    assert.ok(regA.json.token);
    const tokenA = regA.json.token;

    const regB = await request(port, "POST", "/api/auth/register", {
      body: { name: "Bob", email: "bob@example.com", password: "password123" },
    });
    assert.strictEqual(regB.status, 201);
    const tokenB = regB.json.token;

    // 4. Reject invalid protocol & reserved alias
    const badUrl = await request(port, "POST", "/api/urls", {
      token: tokenA,
      body: { originalUrl: "javascript:alert(1)" },
    });
    assert.strictEqual(badUrl.status, 400);

    const reservedAlias = await request(port, "POST", "/api/urls", {
      token: tokenA,
      body: { originalUrl: "https://example.com", customAlias: "dashboard" },
    });
    assert.strictEqual(reservedAlias.status, 400);

    // 5. Create auto-generated and custom-alias links
    const created1 = await request(port, "POST", "/api/urls", {
      token: tokenA,
      body: { originalUrl: "https://nodejs.org/en/docs" },
    });
    assert.strictEqual(created1.status, 201);
    assert.strictEqual(created1.json.url.shortCode.length, 7);

    const created2 = await request(port, "POST", "/api/urls", {
      token: tokenA,
      body: { originalUrl: "https://expressjs.com/", customAlias: "express-docs" },
    });
    assert.strictEqual(created2.status, 201);
    assert.strictEqual(created2.json.url.shortCode, "express-docs");
    const linkId = created2.json.url.id;

    // 6. Real-time 302 redirection increments clicks & records visitHistory
    const redirect = await request(port, "GET", "/express-docs");
    assert.strictEqual(redirect.status, 302);
    assert.strictEqual(redirect.headers.location, "https://expressjs.com/");

    const analyticsA = await request(port, "GET", `/api/urls/${linkId}/analytics`, { token: tokenA });
    assert.strictEqual(analyticsA.status, 200);
    assert.strictEqual(analyticsA.json.analytics.totalClicks, 1);
    assert.strictEqual(analyticsA.json.analytics.visitHistory.length, 1);

    // 7. Ownership check: User B cannot read User A's analytics or delete User A's link
    const analyticsB = await request(port, "GET", `/api/urls/${linkId}/analytics`, { token: tokenB });
    assert.strictEqual(analyticsB.status, 403);

    const delB = await request(port, "DELETE", `/api/urls/${linkId}`, { token: tokenB });
    assert.strictEqual(delB.status, 403);

    // 8. User A can delete own link, and subsequent redirect returns 404
    const delA = await request(port, "DELETE", `/api/urls/${linkId}`, { token: tokenA });
    assert.strictEqual(delA.status, 200);

    const missing = await request(port, "GET", "/express-docs");
    assert.strictEqual(missing.status, 404);

    console.log("[PASS] All URL Shortener auth, Mongoose, redirect, analytics, and ownership tests passed.");
  } finally {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
