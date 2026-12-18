#!/usr/bin/env node
// Acquire the TeleScope catalogue: Wikidata (facts, CC0), English Wikipedia (plot or
// summary text, CC BY-SA), IMDb non-commercial datasets (vote counts only) and
// Wikimedia Commons (free images). Re-runnable, no dependencies, no credentials.
//   node data/catalogue/acquire.mjs            -> writes data/catalogue/films.json
//   node data/catalogue/acquire.mjs --check    -> verifies films.json, exit code 0/1
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { createGunzip } from "node:zlib";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, "films.json");
const SEEDS = path.join(DIR, "seeds.txt");
const CACHE = path.join(tmpdir(), "telescope-catalogue-cache");
const TARGET = 100;
const MIN_TEXT = 500;
const UA = "TeleScopeCatalogue/0.1 (https://github.com/; offline catalogue build) node";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", "Accept-Encoding": "gzip" } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 1500 * 2 ** i;
      console.error(`HTTP ${res.status} ${url.slice(0,60)}, retrying in ${Math.round(wait / 1000)}s`);
      await sleep(Math.min(wait, 30000)); continue;
    }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up: ${url}`);
}
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const WP = "https://en.wikipedia.org/w/api.php";
const WD = "https://www.wikidata.org/w/api.php";

async function check() {
  const films = JSON.parse(await readFile(OUT, "utf8"));
  const withText = films.filter((f) => (f.text?.content ?? "").length >= MIN_TEXT).length;
  const ok = films.length === TARGET && withText >= 90;
  console.log(`films=${films.length} text>=${MIN_TEXT}chars=${withText} -> ${ok ? "PASS" : "FAIL"}`);
  process.exit(ok ? 0 : 1);
}

// 1. Wikipedia titles -> canonical title + Wikidata QID
async function resolveTitles(titles) {
  const map = new Map();
  for (const batch of chunks(titles, 50)) {
    const u = `${WP}?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=${encodeURIComponent(batch.join("|"))}`;
    const j = await getJson(u);
    const alias = new Map();
    for (const n of j.query.normalized ?? []) alias.set(n.from, n.to);
    for (const r of j.query.redirects ?? []) alias.set(r.from, r.to);
    const byTitle = new Map(Object.values(j.query.pages).map((p) => [p.title, p]));
    for (const t of batch) {
      let c = t; for (let k = 0; k < 3 && alias.has(c); k++) c = alias.get(c);
      const p = byTitle.get(c);
      map.set(t, p && !("missing" in p) ? { title: p.title, qid: p.pageprops?.wikibase_item } : null);
    }
  }
  return map;
}

// 2. Wikidata facts via the SPARQL endpoint (the wbgetentities API rate-limits hard).
// Returns entity-shaped objects; labels of referenced items are cached for the
// later "labels" call. wdt: gives best-rank (truthy) statements only.
const SPARQL = "https://query.wikidata.org/sparql";
const PROPS = ["P31", "P345", "P577", "P57", "P495", "P364", "P136", "P18", "P3383"];
const LABELS = {};
async function getEntities(ids, props) {
  const out = {};
  if (props === "labels") {
    for (const id of new Set(ids)) out[id] = { labels: LABELS[id] ? { en: { value: LABELS[id] } } : {} };
    return out;
  }
  for (const batch of chunks([...new Set(ids)], 60)) {
    const q = `SELECT ?item ?itemLabel ?prop ?v ?vLabel WHERE {
      VALUES ?item { ${batch.map((i) => "wd:" + i).join(" ")} }
      VALUES ?prop { ${PROPS.map((p) => "wdt:" + p).join(" ")} }
      OPTIONAL { ?item rdfs:label ?itemLabel FILTER(lang(?itemLabel) = "en") }
      ?item ?prop ?v .
      OPTIONAL { ?v rdfs:label ?vLabel FILTER(lang(?vLabel) = "en") }
    }`;
    const j = await getJson(`${SPARQL}?format=json&query=${encodeURIComponent(q)}`);
    for (const b of j.results.bindings) {
      const qid = b.item.value.split("/").pop();
      const p = b.prop.value.split("/").pop();
      const e = (out[qid] ??= { labels: {}, claims: {} });
      if (b.itemLabel) e.labels.en = { value: b.itemLabel.value };
      let value = b.v.value;
      if (b.v.type === "uri" && value.startsWith("http://www.wikidata.org/entity/")) {
        value = { id: value.split("/").pop() };
        if (b.vLabel) LABELS[value.id] = b.vLabel.value;
      } else if (p === "P577") value = { time: "+" + value };
      else if (value.startsWith("http://commons.wikimedia.org/wiki/Special:FilePath/")) value = decodeURIComponent(value.split("/").pop()).replace(/_/g, " ");
      const list = (e.claims[p] ??= []);
      const key = JSON.stringify(value);
      if (!list.some((c) => JSON.stringify(c.mainsnak.datavalue.value) === key)) list.push({ rank: "normal", mainsnak: { datavalue: { value } } });
    }
  }
  for (const id of ids) out[id] ??= { labels: {}, claims: {} };
  return out;
}
const claimIds = (e, p) => (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated").map((c) => c.mainsnak.datavalue?.value).filter(Boolean);

// 3. Wikipedia plot (or synopsis), falling back to the full article intro
const PLOT_RE = /^(plot|plot summary|synopsis|story|summary|premise|plot synopsis)$/i;
async function getText(title) {
  const j = await getJson(`${WP}?action=query&format=json&prop=extracts|info&inprop=url&explaintext=1&exsectionformat=wiki&redirects=1&titles=${encodeURIComponent(title)}`);
  const page = Object.values(j.query.pages)[0];
  const full = page.extract ?? "";
  const url = page.fullurl;
  const parts = full.split(/\n(?==+ [^=\n]+ =+\n)/);
  const intro = parts[0].trim();
  for (const part of parts.slice(1)) {
    const m = part.match(/^(=+) ([^=\n]+) =+\n([\s\S]*)$/);
    if (m && m[1].length === 2 && PLOT_RE.test(m[2].trim())) {
      // include its sub-sections (=== ... ===) until the next level-2 heading
      const idx = parts.indexOf(part);
      let body = m[3];
      for (const nxt of parts.slice(idx + 1)) { if (/^== /.test(nxt)) break; body += "\n" + nxt.replace(/^=+ ([^=\n]+) =+\n/, "$1\n"); }
      body = body.replace(/\n{3,}/g, "\n\n").trim();
      if (body.length >= 200) return { kind: "plot", section: m[2].trim(), content: body, intro, source_url: `${url}#${m[2].trim().replace(/ /g, "_")}` };
    }
  }
  return { kind: "summary", section: null, content: intro, intro, source_url: url };
}

// 4. IMDb vote counts (title.ratings.tsv.gz, ~9 MB, cached for a day)
async function imdbVotes(ids) {
  await mkdir(CACHE, { recursive: true });
  const file = path.join(CACHE, "title.ratings.tsv.gz");
  const fresh = await stat(file).then((s) => Date.now() - s.mtimeMs < 86400e3).catch(() => false);
  if (!fresh) {
    const res = await fetch("https://datasets.imdbws.com/title.ratings.tsv.gz", { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`IMDb dataset ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
  }
  const want = new Set(ids), out = new Map();
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()) });
  for await (const line of rl) {
    const [id, rating, votes] = line.split("\t");
    if (want.has(id)) out.set(id, { rating: Number(rating), votes: Number(votes) });
  }
  return out;
}

const commonsUrl = (f) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.replace(/ /g, "_"))}`;
const commonsPage = (f) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, "_"))}`;

async function main() {
  const seeds = (await readFile(SEEDS, "utf8")).split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
  const resolved = await resolveTitles(seeds);
  const rejected = [];
  const cands = [];
  for (const s of seeds) {
    const r = resolved.get(s);
    if (!r?.qid) { rejected.push({ seed: s, reason: "no Wikipedia article / Wikidata item" }); continue; }
    if (cands.some((c) => c.qid === r.qid)) { rejected.push({ seed: s, reason: "duplicate" }); continue; }
    cands.push({ seed: s, ...r });
  }
  const ents = await getEntities(cands.map((c) => c.qid), "claims");
  const films = [];
  for (const c of cands) {
    if (films.length >= TARGET) break;
    const e = ents[c.qid];
    const imdb = claimIds(e, "P345").find((v) => /^tt\d+$/.test(v));
    const isFilm = claimIds(e, "P31").some((v) => ["Q11424", "Q24862", "Q506240", "Q202866", "Q24869", "Q17123180", "Q29168811"].includes(v.id));
    if (!imdb || !isFilm) { rejected.push({ seed: c.seed, reason: !imdb ? "no IMDb id" : "not a film item" }); continue; }
    const years = claimIds(e, "P577").map((v) => Number(v.time.slice(1, 5))).filter(Boolean);
    const image = claimIds(e, "P3383")[0] ?? claimIds(e, "P18")[0] ?? null;
    films.push({
      seed: c.seed, qid: c.qid, wikipedia_title: c.title,
      title: e.labels?.en?.value ?? c.title.replace(/ \([^)]*\)$/, ""),
      year: years.length ? Math.min(...years) : null,
      _director: claimIds(e, "P57").map((v) => v.id),
      _country: claimIds(e, "P495").map((v) => v.id),
      _language: claimIds(e, "P364").map((v) => v.id),
      _genre: claimIds(e, "P136").map((v) => v.id),
      imdb_id: imdb, image,
    });
  }
  const refIds = films.flatMap((f) => [...f._director, ...f._country, ...f._language, ...f._genre]);
  const labels = await getEntities(refIds, "labels");
  const L = (ids) => ids.map((id) => labels[id]?.labels?.en?.value).filter(Boolean);
  const votes = await imdbVotes(films.map((f) => f.imdb_id));

  const out = [];
  for (const f of films) {
    const text = await getText(f.wikipedia_title);
    const v = votes.get(f.imdb_id);
    out.push({
      id: f.qid,
      title: f.title,
      year: f.year,
      directors: L(f._director),
      countries: L(f._country),
      languages: L(f._language),
      genres: L(f._genre).map((g) => g.replace(/ film$/, "")),
      text: { kind: text.kind, section: text.section, content: text.content, source_url: text.source_url, license: "CC BY-SA 4.0" },
      summary: text.intro,
      wikipedia_url: text.source_url.split("#")[0],
      wikidata_url: `https://www.wikidata.org/wiki/${f.qid}`,
      imdb: { id: f.imdb_id, url: `https://www.imdb.com/title/${f.imdb_id}/`, votes: v?.votes ?? null, rating: v?.rating ?? null },
      image: f.image ? { file: f.image, url: commonsUrl(f.image), page: commonsPage(f.image) } : null,
    });
    await sleep(100);
  }
  await writeFile(OUT, JSON.stringify(out, null, 2) + "\n");
  await writeFile(path.join(DIR, "rejected.json"), JSON.stringify(rejected, null, 2) + "\n");
  console.log(`wrote ${out.length} films; rejected ${rejected.length}; reserves unused ${Math.max(0, cands.length - films.length - rejected.filter(r=>!/no Wikipedia|duplicate/.test(r.reason)).length)}`);
  if (out.length < TARGET) { console.error(`only ${out.length} films: add seeds`); process.exit(1); }
}

if (process.argv.includes("--check")) await check(); else await main();
