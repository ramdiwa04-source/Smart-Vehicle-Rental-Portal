import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Collect all top-level HTML entry points automatically
const htmlEntries = Object.fromEntries(
  readdirSync(__dirname)
    .filter((name) => name.endsWith(".html"))
    .map((name) => [name.replace(/\.html$/, ""), resolve(__dirname, name)])
);

// Copy classic (non-module) root .js and .css files referenced with ./<file>?v=...
// so Vite/Rollup multi-page builds never drop them in dist/.
function copyClassicFrontendAssets() {
  return {
    name: "copy-classic-frontend-assets",
    closeBundle() {
      const outDir = resolve(__dirname, "dist");
      mkdirSync(outDir, { recursive: true });
      for (const name of readdirSync(__dirname)) {
        if (name === "vite.config.js") continue;
        if (name.endsWith(".js") || name.endsWith(".css")) {
          copyFileSync(resolve(__dirname, name), resolve(outDir, name));
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [tailwind(), copyClassicFrontendAssets()],
  build: {
    rollupOptions: {
      input: htmlEntries,
    },
  },
  server: { proxy: { "/api": "http://localhost:8080" } },
  test: { environment: "jsdom" },
});
