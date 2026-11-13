/// <reference types="vitest" />
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const ROOT = fileURLToPath(new URL(".", import.meta.url));

/**
 * Derleme kimliği: uygulama içeriğinin özeti (src, public, index.html, package.json).
 * Uygulama kendi kimliğini sunucudakiyle karşılaştırıp "yeni sürüm" uyarısı gösterir.
 * ticker.json bilerek dışarıda: fiyat şeridi her gün commit edilip yeniden yayınlanır;
 * commit kimliği kullanılsaydı oyuncu her gün boş yere "yeni sürüm" uyarısı görürdü.
 */
function contentHash(): string {
  const hash = createHash("sha256");
  const walk = (dir: string): string[] =>
    readdirSync(dir)
      .sort()
      .flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const files = [...walk(join(ROOT, "src")), ...walk(join(ROOT, "public")), join(ROOT, "index.html"), join(ROOT, "package.json")];
  for (const f of files) {
    if (f.endsWith("ticker.json")) continue;
    hash.update(f.slice(ROOT.length).replace(/\\/g, "/"));
    // Satır sonu farkı (Windows/Linux) kimliği değiştirmesin
    hash.update(readFileSync(f).toString("latin1").replace(/\r\n/g, "\n"), "latin1");
  }
  return hash.digest("hex").slice(0, 10);
}

const BUILD_ID = contentHash();
/** Oyunun sürümü (package.json). Her yayında ikinci hane artar: 1.6 → 1.7. */
const APP_VERSION: string = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

/**
 * dist/version.json: sunucudaki güncel sürümü bildirir (service worker önbelleğe almaz).
 * dist/sw.js: önbellek adına derleme kimliği yazılır; yeni sürümde eski önbellek kendiliğinden silinir.
 */
function versionFile(): Plugin {
  let outDir = "dist";
  return {
    name: "version-file",
    apply: "build",
    configResolved(c) {
      outDir = c.build.outDir;
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID, version: APP_VERSION }) });
    },
    closeBundle() {
      const sw = join(ROOT, outDir, "sw.js");
      writeFileSync(sw, readFileSync(sw, "utf8").replace("__BUILD_ID__", BUILD_ID));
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
