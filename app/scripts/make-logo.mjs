// Logo ve favicon'u src/ui/logoArt.ts'ten üretir: node scripts/make-logo.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildLogoSvg } from "../src/ui/logoArt.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = buildLogoSvg();
for (const name of ["logo.svg", "favicon.svg"]) {
  writeFileSync(join(root, "public", name), svg);
  console.log(`public/${name} yazıldı (${svg.length} bayt)`);
}
