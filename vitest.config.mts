import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { coverage: { include: ["src/lib/scoring/index.ts"], reporter: ["text", "json-summary"] } },
});
