/// <reference types="vitest" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Derleme kimliği: Vercel'de commit, yerelde zaman damgası. Uygulama kendi kimliğini sunucudakiyle karşılaştırır. */
const BUILD_ID = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || Date.now().toString(36);

/** dist/version.json: sunucudaki güncel sürümü bildirir (service worker önbelleğe almaz). */
function versionFile(): Plugin {
  return {
    name: "version-file",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  base: "./",
  define: {
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(BUILD_ID),
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
