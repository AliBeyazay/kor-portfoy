/// <reference types="vitest" />
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Derleme kimliği: Vercel'de commit, yerelde zaman damgası. Uygulama kendi kimliğini sunucudakiyle karşılaştırır. */
const BUILD_ID = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || Date.now().toString(36);
/** Oyunun sürümü (package.json). Her yayında ikinci hane artar: 1.6 → 1.7. */
const APP_VERSION: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

/** dist/version.json: sunucudaki güncel sürümü bildirir (service worker önbelleğe almaz). */
function versionFile(): Plugin {
  return {
    name: "version-file",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID, version: APP_VERSION }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  base: "./",
  define: {
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(BUILD_ID),
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(APP_VERSION),
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
