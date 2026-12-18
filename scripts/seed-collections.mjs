// Seeds Explore (R10): 2 demo curators and 3 published collections from
// data/seed/collections.json. Safe to run again: curators are found by email,
// collections by curator and title, and each collection's films are replaced.
// Run scripts/load-catalogue.mjs first (collection films reference the films).
// Usage: node scripts/seed-collections.mjs   (reads .env.local; prints no secrets)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { createClient } from "@supabase/supabase-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(root, ".env.local"), quiet: true });

for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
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

const DAY = 24 * 60 * 60 * 1000;

async function findUserByEmail(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`list users: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
}

async function ensureCurator({ email, display_name }) {
  let user = await findUserByEmail(email);
  if (!user) {
    // Demo curators never sign in: a random password that is not kept.
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: crypto.randomBytes(24).toString("base64url"),
      email_confirm: true,
      user_metadata: { display_name, demo_curator: true },
    });
    if (error) throw new Error(`create curator ${email}: ${error.message}`);
    user = data.user;
    console.log(`created curator ${display_name}`);
  } else {
    console.log(`found curator ${display_name}`);
  }
  // The auth trigger creates the profile; this keeps the display name current.
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, display_name }, { onConflict: "id" });
  if (error) throw new Error(`profile for ${email}: ${error.message}`);
  return user.id;
}

async function ensureCollection(userId, spec) {
  const { data: existing, error: findError } = await supabase
    .from("collections")
    .select("id")
    .eq("user_id", userId)
    .eq("title", spec.title)
    .maybeSingle();
  if (findError) throw new Error(`find collection ${spec.title}: ${findError.message}`);

  let id = existing?.id;
  if (id) {
    // Keep published_at as first seeded, so newer member collections stay on top.
    const { error } = await supabase
      .from("collections")
      .update({ introduction: spec.introduction, is_public: true })
      .eq("id", id);
    if (error) throw new Error(`update collection ${spec.title}: ${error.message}`);
  } else {
    const { data, error } = await supabase
      .from("collections")
      .insert({
        user_id: userId,
        title: spec.title,
        introduction: spec.introduction,
        is_public: true,
        published_at: new Date(Date.now() - spec.published_days_ago * DAY).toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(`insert collection ${spec.title}: ${error.message}`);
    id = data.id;
  }

  const rows = spec.films.map((f, position) => ({
    collection_id: id,
    film_id: f.id,
    note: f.note,
    position,
  }));
  const { error: upsertError } = await supabase
    .from("collection_films")
    .upsert(rows, { onConflict: "collection_id,film_id" });
  if (upsertError) throw new Error(`films of ${spec.title}: ${upsertError.message}`);

  const keep = spec.films.map((f) => f.id);
  const { error: pruneError } = await supabase
    .from("collection_films")
    .delete()
    .eq("collection_id", id)
    .not("film_id", "in", `(${keep.join(",")})`);
  if (pruneError) throw new Error(`prune films of ${spec.title}: ${pruneError.message}`);

  console.log(`seeded "${spec.title}" with ${rows.length} films`);
}

async function main() {
  const seed = JSON.parse(
    fs.readFileSync(path.join(root, "data/seed/collections.json"), "utf8"),
  );

  // Fail early, with the ids, if a film is not in the loaded catalogue.
  const filmIds = [...new Set(seed.collections.flatMap((c) => c.films.map((f) => f.id)))];
  const { data: films, error } = await supabase.from("films").select("id").in("id", filmIds);
  if (error) throw new Error(`check films: ${error.message}`);
  const missing = filmIds.filter((id) => !films.some((f) => f.id === id));
  if (missing.length) {
    throw new Error(`films not in the catalogue (run load-catalogue first?): ${missing.join(", ")}`);
  }

  const curatorIds = {};
  for (const curator of seed.curators) curatorIds[curator.key] = await ensureCurator(curator);
  for (const collection of seed.collections) {
    await ensureCollection(curatorIds[collection.curator], collection);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
