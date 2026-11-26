import path from "path";
import { defineConfig } from "vitest/config";

// Unit tests: every src/**/*.test.ts(x) file. A separate config from vite.config.ts because the
// tests need none of its plugins; only the import aliases are repeated.
export default defineConfig({
  resolve: {
    alias: {
      "@ds": path.resolve(__dirname, "./src/design-systems/skita"),
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "jsdom",
  },
});
