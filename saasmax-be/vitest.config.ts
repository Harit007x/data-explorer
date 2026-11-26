import { defineConfig } from "vitest/config";

// Unit tests: every src/**/*.test.ts file, run in Node.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    env: { NODE_ENV: "test" },
  },
});
