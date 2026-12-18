#!/usr/bin/env node
// smoke.mjs: checks that the deployed URL answers 2xx. Zero dependencies.
// URL from the first argument or SMOKE_URL. Retries for about 2 minutes.

const url = process.argv[2] || process.env.SMOKE_URL;
if (!url) {
  console.log("smoke: no deployed URL yet (set in wave 0)");
  process.exit(1);
}

const deadline = Date.now() + 120_000;
let last = "no response";
while (Date.now() < deadline) {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
    if (res.status >= 200 && res.status < 300) {
      console.log(`smoke: ${res.status} ${url}`);
      process.exit(0);
    }
    last = `status ${res.status}`;
  } catch (e) {
    last = e instanceof Error ? e.message : String(e);
  }
  await new Promise((r) => setTimeout(r, 5_000));
}
console.log(`smoke: FAILED ${url} (${last})`);
process.exit(1);
