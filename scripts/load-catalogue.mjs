// Loads data/catalogue/films.json into Supabase and embeds every film that has
// no embedding yet (voyage-4-large, batches of 25). Safe to run again: films are
// upserted by id and embedded films are skipped (pass --reembed to redo all).
// Usage: node scripts/load-catalogue.mjs     (reads .env.local; prints no secrets)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { embedTexts, filmEmbeddingText, toPgVector } from "../src/lib/embeddings.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(root, ".env.local"), quiet: true });

const BATCH = 25;
const reembed = process.argv.includes("--reembed");

for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "VOYAGE_API_KEY"]) {
  if (!process.env[name]) {
    console.error(`${name} is not set (expected in .env.local)`);
    process.exit(1);
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

function toRow(film) {
  return {
    id: film.id,
    title: film.title,
    year: film.year ?? null,
    directors: film.directors ?? [],
    countries: film.countries ?? [],
    languages: film.languages ?? [],
    genres: film.genres ?? [],
    text_kind: film.text?.kind ?? null,
    text_section: film.text?.section ?? null,
    text_content: film.text?.content ?? "",
    text_source_url: film.text?.source_url ?? null,
    text_license: film.text?.license ?? null,
    summary: film.summary ?? null,
    wikipedia_url: film.wikipedia_url ?? null,
    wikidata_url: film.wikidata_url ?? null,
    imdb_id: film.imdb?.id ?? null,
    imdb_url: film.imdb?.url ?? null,
    imdb_votes: film.imdb?.votes ?? null,
    imdb_rating: film.imdb?.rating ?? null,
    image: film.image ?? null,
  };
}

async function main() {
  const films = JSON.parse(
    fs.readFileSync(path.join(root, "data/catalogue/films.json"), "utf8"),
  );
  const rows = films.map(toRow);

  // Upsert metadata only; the embedding column is left as it is.
  const { error: upsertError } = await supabase.from("films").upsert(rows, { onConflict: "id" });
  if (upsertError) throw new Error(`upsert films: ${upsertError.message}`);
  console.log(`upserted ${rows.length} films`);

  const { data: embedded, error: readError } = await supabase
    .from("films")
    .select("id")
    .not("embedding", "is", null);
  if (readError) throw new Error(`read embedded films: ${readError.message}`);
  const done = new Set(reembed ? [] : embedded.map((r) => r.id));
  const todo = rows.filter((r) => !done.has(r.id));
  console.log(`${done.size} already embedded, ${todo.length} to embed`);

  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const vectors = await embedWithRetry(batch.map(filmEmbeddingText));
    const embeddedAt = new Date().toISOString();
    for (let j = 0; j < batch.length; j++) {
      const { error } = await supabase
        .from("films")
        .update({ embedding: toPgVector(vectors[j]), embedded_at: embeddedAt })
        .eq("id", batch[j].id);
      if (error) throw new Error(`store embedding for ${batch[j].id}: ${error.message}`);
    }
    console.log(`embedded ${Math.min(i + BATCH, todo.length)}/${todo.length}`);
  }

  const { count, error: countError } = await supabase
    .from("films")
    .select("id", { count: "exact", head: true })
    .not("embedding", "is", null);
  if (countError) throw new Error(`count: ${countError.message}`);
  console.log(`films with embeddings: ${count}`);
}

async function embedWithRetry(texts, attempts = 4) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await embedTexts(texts, "document");
    } catch (err) {
      const retryable = err.status === 429 || (err.status ?? 0) >= 500;
      if (!retryable || attempt >= attempts) throw err;
      const wait = 2000 * attempt;
      console.warn(`embeddings HTTP ${err.status}; retrying in ${wait / 1000}s`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
