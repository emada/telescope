#!/usr/bin/env node
// migrate.mjs: applies pending SQL migrations in supabase/migrations to the linked
// hosted Supabase project. Reads SUPABASE_DB_PASSWORD from the environment or
// .env.local (never printed). Migrations are additive, so the live app keeps working.
import { spawnSync } from "node:child_process";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error("migrate: SUPABASE_DB_PASSWORD is not set (.env.local or the environment)");
  process.exit(1);
}

const result = spawnSync(
  "supabase",
  ["db", "push", "--remote", "--yes"],
  {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, SUPABASE_DB_PASSWORD: password, SUPABASE_YES: "1" },
  },
);
process.exit(result.status ?? 1);
