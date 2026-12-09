import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  // Absolute base: with browser routing, deep links like /planning/stock must still load /assets/*.
  base: "/",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "jsdom",
    globals: true,
    // e2e/*.unit.ts are plain unit tests of e2e helpers; the Playwright specs are excluded.
    include: ["src/**/*.test.ts?(x)", "e2e/**/*.unit.ts"],
    exclude: ["e2e/**/*.spec.ts", "node_modules/**"],
  },
});
