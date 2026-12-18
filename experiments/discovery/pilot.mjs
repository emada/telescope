// Discovery pilot: Voyage embedding match (voyage-4-large via MongoDB Atlas Model API)
// + Claude selection and explanation, on a small sample of real films with Wikipedia text.
// Usage: node pilot.mjs   (reads keys from the nearest .env.local; never prints them)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPORT = path.join(here, "REPORT.md");
const SAMPLE = path.join(here, "films-sample.json");
const EMBED_URLS = ["https://ai.mongodb.com/v1/embeddings", "https://api.voyageai.com/v1/embeddings"];
let EMBED_URL = EMBED_URLS[0];
const embedNotes = [];
const EMBED_MODEL = "voyage-4-large";
const CLAUDE_MODEL = "claude-opus-5-5";
const SHORTLIST = 12;
const PICKS = 5;

const REQUESTS = {
  initial:
    "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films.",
  refined: "Something more introspective, less adventurous, and preferably European.",
};

// Wikipedia article titles: mostly lesser-known / art-house, a few popular titles for contrast.
const TITLES = [
  "Into the Wild (film)", "The Way (2010 film)", "Paterson (film)", "Leave No Trace (film)",
  "Taste of Cherry", "Ikiru", "Stalker (1979 film)", "Le quattro volte", "Wild Strawberries (film)",
  "Captain Fantastic (film)", "The Turin Horse", "Into Great Silence", "Vagabond (1985 film)",
  "Kings of the Road", "Alice in the Cities", "Of Gods and Men (film)", "A Hidden Life (film)",
  "Happy as Lazzaro", "The Great Beauty", "Le Havre (film)", "Nomadland",
  "Mad Max: Fury Road", "The Hangover", "Amélie",
];

function loadEnv() {
  let dir = here;
  for (let i = 0; i < 8; i++) {
    const f = path.join(dir, ".env.local");
    if (fs.existsSync(f)) {
      for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
      return f;
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}

const now = () => performance.now();
const ms = (t) => Math.round(now() - t);

function stripWikitext(s) {
  let prev;
  do { prev = s; s = s.replace(/\{\{[^{}]*\}\}/g, ""); } while (s !== prev); // nested templates
  return s
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[\s\S]*?<\/ref>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:File|Image|Category):[^\]]*(?:\[\[[^\]]*\]\][^\]]*)*\]\]/gi, "")
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fetchRaw(title, depth = 0) {
  const u = `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(title.replace(/ /g, "_"))}&action=raw`;
  const r = await fetch(u, { headers: { "User-Agent": "discovery-pilot/0.1 (research script)" } });
  if (!r.ok) return null;
  const wt = await r.text();
  const redirect = wt.match(/^#REDIRECT\s*\[\[([^\]#|]+)/i);
  if (redirect && depth < 2) return fetchRaw(redirect[1], depth + 1);
  const lead = wt.split(/\n==[^=]/)[0];
  const plot = wt.match(/\n==\s*(Plot|Synopsis|Plot summary|Story|Premise|Content|Summary)\s*==\n([\s\S]*?)(?=\n==[^=])/i);
  await new Promise((s) => setTimeout(s, 300));
  return { title, text: stripWikitext(lead) + (plot ? "\n\nPlot: " + stripWikitext(plot[2]) : "") };
}

async function fetchFilms() {
  if (fs.existsSync(SAMPLE)) return JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
  const films = [];
  for (const title of TITLES) {
    // The MediaWiki action API was rate-limited (HTTP 429) from this machine; action=raw is not.
    const raw = await fetchRaw(title);
    if (raw) {
      films.push({ id: films.length + 1, title: raw.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(raw.title.replace(/ /g, "_"))}`, text: raw.text.slice(0, 3000) });
      continue;
    }
    const u = new URL("https://en.wikipedia.org/w/api.php");
    Object.entries({
      action: "query", prop: "extracts|info", inprop: "url", explaintext: "1",
      exsectionformat: "plain", redirects: "1", format: "json", titles: title,
    }).forEach(([k, v]) => u.searchParams.set(k, v));
    let data;
    for (let attempt = 0; attempt < 5 && !data; attempt++) {
      const r = await fetch(u, { headers: { "User-Agent": "discovery-pilot/0.1 (research script)", "Api-User-Agent": "discovery-pilot/0.1" } });
      if (r.ok) data = await r.json();
      else await new Promise((s) => setTimeout(s, 2000 * (attempt + 1)));
    }
    if (!data) throw new Error(`Wikipedia fetch failed for ${title}`);
    await new Promise((s) => setTimeout(s, 400));
    const page = Object.values(data.query.pages)[0];
    if (!page.extract) { console.warn("no text for", title); continue; }
    // Keep the lead plus the plot: cut before reception/production-type sections.
    const text = page.extract.split(/\n(?:Cast|Production|Reception|Release|Accolades|Soundtrack|Critical reception|Box office|References)\n/)[0];
    films.push({ id: films.length + 1, title: page.title, url: page.fullurl, text: text.slice(0, 3000) });
  }
  fs.writeFileSync(SAMPLE, JSON.stringify(films, null, 2));
  return films;
}

async function embed(inputs, inputType) {
  const r = await embedAt(EMBED_URL, inputs, inputType);
  if (r.status === 403 && EMBED_URL === EMBED_URLS[0]) {
    embedNotes.push(`${EMBED_URLS[0]} returned 403 (the key is not a MongoDB Atlas key); fell back to ${EMBED_URLS[1]}`);
    EMBED_URL = EMBED_URLS[1];
    return embed(inputs, inputType);
  }
  return parseEmbed(r);
}

async function embedAt(url, inputs, inputType) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.VOYAGE_API_KEY}` },
    body: JSON.stringify({ model: EMBED_MODEL, input: inputs, input_type: inputType }),
  });
}

async function parseEmbed(r) {
  if (!r.ok) throw new Error(`embeddings HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  return { vectors: j.data.map((d) => d.embedding), usage: j.usage };
}

const cos = (a, b) => {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return d / Math.sqrt(na * nb);
};

const SYSTEM = `You are TeleScope's film guide. You recommend ONLY films from the candidate list you are given, identified by their id; never mention or invent any other title.
Favour lesser-known films over famous ones when they fit equally well. Pick up to ${PICKS} films that genuinely fit the request (fewer if fewer fit), and for each write 2-3 sentences explaining why it fits this person's request, grounded in the candidate text.
Answer with JSON only, no prose around it: {"picks":[{"id":<number>,"why":"<explanation>"}]}`;

async function askClaude(client, conversation, shortlist, shownIds) {
  const candidates = shortlist
    .map((f) => `<film id="${f.id}" title="${f.title}">\n${f.text.slice(0, 1800)}\n</film>`)
    .join("\n");
  const convo = conversation.map((c, i) => `Turn ${i + 1}: ${c}`).join("\n");
  const shown = shownIds.length ? `\nFilms already shown to the person (avoid repeating unless clearly best): ${shownIds.join(", ")}` : "";
  const t = now();
  const res = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    output_config: { effort: "low" },
    system: SYSTEM,
    messages: [{ role: "user", content: `<candidates>\n${candidates}\n</candidates>\n\nConversation so far:\n${convo}${shown}\n\nPick and explain for the latest turn, taking the whole conversation into account.` }],
  });
  const elapsed = ms(t);
  if (res.stop_reason === "refusal") throw new Error("Claude refused");
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  return { picks: json.picks, elapsed, usage: res.usage };
}

function writeBlocked(reason) {
  const body = `# Discovery pilot: REPORT\n\nStatus: **blocked**\n\n- Initial request: blocked: ${reason}\n- Refined request: blocked: ${reason}\n`;
  fs.writeFileSync(REPORT, body);
  console.log("blocked:", reason);
}

async function main() {
  const envFile = loadEnv();
  const missing = ["VOYAGE_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) return writeBlocked(`missing ${missing.join(", ")} (.env.local ${envFile ? "found" : "not found"})`);

  const client = new Anthropic();
  const timings = {};
  let t = now();
  const films = await fetchFilms();
  timings.fetchFilms = ms(t);

  t = now();
  const docs = await embed(films.map((f) => `${f.title}\n${f.text}`), "document");
  timings.embedDocs = ms(t);
  films.forEach((f, i) => (f.vec = docs.vectors[i]));
  const dim = docs.vectors[0].length;

  const rounds = [];
  const conversation = [];
  let shown = [];
  for (const [name, req] of Object.entries(REQUESTS)) {
    conversation.push(req);
    const queryText = conversation.join("\n");
    const tq = now();
    const q = (await embed([queryText], "query")).vectors[0];
    const embedMs = ms(tq);
    const ranked = films.map((f) => ({ f, s: cos(q, f.vec) })).sort((a, b) => b.s - a.s);
    const shortlist = ranked.slice(0, SHORTLIST).map((x) => x.f);
    const tc = now();
    const out = await askClaude(client, conversation, shortlist, shown.map((id) => films.find((f) => f.id === id).title));
    const valid = out.picks.filter((p) => shortlist.some((f) => f.id === p.id));
    rounds.push({ name, req, embedMs, claudeMs: out.elapsed, totalMs: ms(tq), ranked, picks: out.picks, invalid: out.picks.length - valid.length, usage: out.usage });
    shown = shown.concat(valid.map((p) => p.id));
    void tc;
  }

  const byId = new Map(films.map((f) => [f.id, f]));
  let md = `# Discovery pilot: REPORT\n\nStatus: **results** (run ${new Date().toISOString()})\n\n`;
  md += `Setup: ${films.length} real films (Wikipedia lead + plot, up to 3,000 chars each, see films-sample.json); embeddings \`${EMBED_MODEL}\` via ${EMBED_URL} (dimension ${dim}, input_type document/query); cosine top-${SHORTLIST} shortlist; Claude \`${CLAUDE_MODEL}\` (effort low) picks up to ${PICKS} and explains. Refinement embeds the whole conversation and tells Claude which films were already shown.\n\n`;
  if (embedNotes.length) md += `Embedding endpoint note: ${embedNotes[0]}.\n\n`;
  md += `Timings: Wikipedia fetch ${timings.fetchFilms} ms (cached after first run); embedding ${films.length} documents ${timings.embedDocs} ms (${docs.usage?.total_tokens ?? "?"} tokens).\n\n`;
  for (const r of rounds) {
    md += `## ${r.name === "initial" ? "Initial request" : "Refined request"}\n\n> ${r.req}\n\n`;
    md += `Timings: query embedding ${r.embedMs} ms, Claude ${r.claudeMs} ms, total ${r.totalMs} ms. Claude tokens: in ${r.usage.input_tokens}, out ${r.usage.output_tokens}. Picks outside the shortlist: ${r.invalid}.\n\n`;
    md += `Embedding ranking (top ${SHORTLIST} = shortlist): ${r.ranked.slice(0, SHORTLIST).map((x, i) => `${i + 1}. ${x.f.title} (${x.s.toFixed(3)})`).join("; ")}. Bottom 3: ${r.ranked.slice(-3).map((x) => `${x.f.title} (${x.s.toFixed(3)})`).join("; ")}.\n\n`;
    md += `Picks:\n\n`;
    for (const p of r.picks) {
      const f = byId.get(p.id);
      md += `- **${f ? `[${f.title}](${f.url})` : `UNKNOWN id ${p.id}`}**: ${p.why}\n`;
    }
    md += `\n`;
  }
  fs.writeFileSync(REPORT, md);
  console.log(md);
}

main().catch((e) => {
  const msg = String(e?.message ?? e).replace(/(sk-|pa-|al-)[A-Za-z0-9_\-]+/g, "[redacted]");
  if (/401|403|authentication|api key/i.test(msg)) writeBlocked(`credential rejected: ${msg.slice(0, 200)}`);
  else {
    fs.writeFileSync(REPORT, `# Discovery pilot: REPORT\n\nStatus: **failed**\n\n- Initial request: failed: ${msg.slice(0, 400)}\n- Refined request: failed: same run\n`);
    console.error("failed:", msg);
  }
  process.exitCode = 1;
});
