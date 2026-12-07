import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // The first hook in a database test file migrates a fresh PGlite, which takes up to ~10 s with every core busy.
    hookTimeout: 30_000,
  },
});
