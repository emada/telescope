import { defineConfig } from "vitest/config";
import path from "node:path";

// Offline unit tests only. Integration tests (*.int.test.*) run through
// vitest.int.config.mts so `verify:fast` never needs network or credentials.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
    exclude: [
      "**/node_modules/**",
      ".claude/**",
      ".next/**",
      "e2e/**",
      "tests/integration/**",
      "**/*.int.test.*",
    ],
    environment: "node",
  },
});
