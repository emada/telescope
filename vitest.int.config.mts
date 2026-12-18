import { defineConfig } from "vitest/config";
import { config as loadDotenv } from "dotenv";
import path from "node:path";

// Integration tests against the live Supabase project and APIs.
// Run with: npx vitest run --config vitest.int.config.mts [path]
// Variables come from .env.local (git-ignored); values already set in the
// environment win.
const fromFile = loadDotenv({
  path: path.resolve(import.meta.dirname, ".env.local"),
  quiet: true,
  processEnv: {},
}).parsed ?? {};

const env: Record<string, string> = { ...fromFile };
for (const [key, value] of Object.entries(process.env)) {
  if (value !== undefined) env[key] = value;
}

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    include: [
      "src/**/*.int.test.{ts,tsx}",
      "tests/integration/**/*.test.{ts,tsx}",
    ],
    exclude: ["**/node_modules/**", ".claude/**", ".next/**", "e2e/**"],
    environment: "node",
    env,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Live tests share one database: run files one after another.
    fileParallelism: false,
    passWithNoTests: true,
  },
});
