const BASE = "http://localhost:3000";

async function main() {
  const made = await fetch(`${BASE}/shorten`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/load-" + Date.now() }),
  });

  const shortUrl = (await made.json()).shortUrl;
  let start = performance.now();
  for (let i = 0; i < 500; i++) {
    await fetch(shortUrl, { redirect: "manual" });
  }
  const seqMs = performance.now() - start;
  console.log(
    "Sequential:",
    Math.round(seqMs),
    "ms |",
    Math.round(500 / (seqMs / 1000)),
    "req/s |",
    (seqMs / 500).toFixed(2),
    "ms per request",
  );

  // ---- concurrent: 10 rounds of 50 at once ----
  start = performance.now();
  for (let round = 0; round < 10; round++) {
    const batch = [];
    for (let i = 0; i < 50; i++) {
      batch.push(fetch(shortUrl, { redirect: "manual" }));
    }
    await Promise.all(batch);
  }
  const conMs = performance.now() - start;
  console.log(
    "Concurrent:",
    Math.round(conMs),
    "ms |",
    Math.round(500 / (conMs / 1000)),
    "req/s |",
    (conMs / 500).toFixed(2),
    "ms per request (total time / 500)",
  );

  console.log("Speedup:", (seqMs / conMs).toFixed(1) + "x");
}

main();
