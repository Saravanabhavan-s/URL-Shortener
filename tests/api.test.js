// Regression tests for the URL shortener.
// Run: npm test   (or: node --test tests/api.test.js)
// The server is started by this file on port 3999 with an in-memory database,
// so your real urls.db is never touched.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const path = require("node:path");

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;
let server;

// ---------- helpers (so each test stays short) ----------

// POST /shorten with a JSON body. Returns { status, body, code }.
async function shorten(payload) {
  const res = await fetch(`${BASE}/shorten`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  const code = body.shortUrl ? body.shortUrl.split("/").pop() : null;
  return { status: res.status, body, code };
}

// GET /<code> WITHOUT following the redirect, so we can see the 302 itself.
async function open(code) {
  const res = await fetch(`${BASE}/${code}`, { redirect: "manual" });
  return { status: res.status, location: res.headers.get("location") };
}

// GET /stats/<code>
async function stats(code) {
  const res = await fetch(`${BASE}/stats/${code}`);
  return { status: res.status, body: await res.json() };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- setup / teardown ----------

before(async () => {
  // start the real server, on its own port, with a throwaway in-memory DB
  server = spawn("node", [path.join(__dirname, "..", "src", "server.js")], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DB_FILE: ":memory:",
      RATE_LIMIT_MAX: "100000",
    },
  });
  await sleep(800); // give it time to start listening
});

after(() => {
  server.kill();
});

// ---------- tests ----------

test("1. creating a link gives 201 and a shortUrl", async () => {
  const r = await shorten({ url: "https://example.com/t1" });
  assert.strictEqual(r.status, 201);
  assert.ok(r.body.shortUrl, "response should contain shortUrl");
});

test("2. same URL again gives 200 and the same code", async () => {
  const first = await shorten({ url: "https://example.com/t2" });
  const second = await shorten({ url: "https://example.com/t2" });
  assert.strictEqual(first.status, 201);
  assert.strictEqual(second.status, 200);
  assert.strictEqual(first.code, second.code);
});

test("3. missing url gives 400", async () => {
  const r = await shorten({});
  assert.strictEqual(r.status, 400);
});

test("4. custom alias gives 201, the same alias again gives 409", async () => {
  const first = await shorten({
    url: "https://example.com/t4",
    alias: "myalias",
  });
  const second = await shorten({
    url: "https://example.com/t4b",
    alias: "myalias",
  });
  assert.strictEqual(first.status, 201);
  assert.strictEqual(second.status, 409);
});

test("5. invalid alias gives 400", async () => {
  const r = await shorten({ url: "https://example.com/t5", alias: "a!" });
  assert.strictEqual(r.status, 400);
});

test("6. bad ttlSeconds gives 400", async () => {
  for (const bad of [-1, 0, "abc"]) {
    const r = await shorten({ url: "https://example.com/t6", ttlSeconds: bad });
    assert.strictEqual(
      r.status,
      400,
      `ttlSeconds=${JSON.stringify(bad)} should be 400`,
    );
  }
});

test("7. opening a link gives 302 and the right Location", async () => {
  const made = await shorten({ url: "https://example.com/t7" });
  const r = await open(made.code);
  assert.strictEqual(r.status, 302);
  assert.strictEqual(r.location, "https://example.com/t7");
});

test("8. unknown code gives 404", async () => {
  const r = await open("doesnotexist");
  assert.strictEqual(r.status, 404);
});

test("9. expired link gives 410", async () => {
  const made = await shorten({ url: "https://example.com/t9", ttlSeconds: 1 });
  assert.strictEqual((await open(made.code)).status, 302); // works at first
  await sleep(1500); // let it expire
  assert.strictEqual((await open(made.code)).status, 410); // now gone
});

test("10. stats shows 200 and click_count equals the hits made", async () => {
  const made = await shorten({ url: "https://example.com/t10" });
  await open(made.code);
  await open(made.code);
  await open(made.code);
  const s = await stats(made.code);
  assert.strictEqual(s.status, 200);
  assert.strictEqual(s.body.click_count, 3);
});

test("11. DELETE removes a link, even if it was cached", async () => {
  const made = await shorten({ url: "https://example.com/t11" });
  assert.strictEqual((await open(made.code)).status, 302); // fills the cache
  const del = await fetch(`${BASE}/${made.code}`, { method: "DELETE" });
  assert.strictEqual(del.status, 204);
  assert.strictEqual((await open(made.code)).status, 404); // must NOT be stale
  const again = await fetch(`${BASE}/${made.code}`, { method: "DELETE" });
  assert.strictEqual(again.status, 404); // already gone
});

test("12. PUT changes where a cached link points", async () => {
  const made = await shorten({ url: "https://example.com/t12-old" });
  assert.strictEqual(
    (await open(made.code)).location,
    "https://example.com/t12-old",
  );
  const put = await fetch(`${BASE}/${made.code}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/t12-new" }),
  });
  assert.strictEqual(put.status, 200);
  assert.strictEqual(
    (await open(made.code)).location,
    "https://example.com/t12-new",
  );
});

test("13. PUT: missing url gives 400, unknown code gives 404", async () => {
  const made = await shorten({ url: "https://example.com/t13" });
  const noBody = await fetch(`${BASE}/${made.code}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.strictEqual(noBody.status, 400);
  const unknown = await fetch(`${BASE}/nope123`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/x" }),
  });
  assert.strictEqual(unknown.status, 404);
});
