#!/usr/bin/env node
// smoke.mjs: checks that the deployed app itself answers. Zero dependencies.
// URL from the first argument or SMOKE_URL. Retries for about 2 minutes.
// Passes only when the redirects end on the same host with a 2xx page that is
// TeleScope's own (a host login page, such as Vercel Deployment Protection, fails).

const url = process.argv[2] || process.env.SMOKE_URL;
if (!url) {
  console.log("smoke: no deployed URL yet (set in wave 0)");
  process.exit(1);
}

const host = new URL(url).host;
const deadline = Date.now() + 120_000;
let last = "no response";
while (Date.now() < deadline) {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
    const finalUrl = new URL(res.url || url);
    const body = res.ok ? await res.text() : "";
    if (finalUrl.host !== host) {
      last = `redirected off the app to ${finalUrl.host}${finalUrl.pathname} (host protection or login?)`;
    } else if (!res.ok) {
      last = `status ${res.status} at ${finalUrl.pathname}`;
    } else if (!body.includes("TeleScope")) {
      last = `status ${res.status} at ${finalUrl.pathname}, but the page is not TeleScope's`;
    } else {
      console.log(`smoke: ${res.status} ${finalUrl.href}`);
      process.exit(0);
    }
  } catch (e) {
    last = e instanceof Error ? e.message : String(e);
  }
  await new Promise((r) => setTimeout(r, 5_000));
}
console.log(`smoke: FAILED ${url} (${last})`);
process.exit(1);
