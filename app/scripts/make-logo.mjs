// Logo (src/ui/logoArt.ts) ile favicon, uygulama ikonları ve açılış animasyonunu
// (dans eden Başkan, src/ui/danceArt.ts) üretir: npm run logo
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { DANCE_FRAMES, DANCE_H, DANCE_ICON, DANCE_PAL, DANCE_W } from "../src/ui/danceArt.ts";
import { buildLogoSvg } from "../src/ui/logoArt.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (name, data) => {
  writeFileSync(join(root, "public", name), data);
  console.log(`public/${name} yazıldı (${data.length} bayt)`);
};

out("logo.svg", buildLogoSvg());

/* ---------- Bağımlılıksız PNG kodlayıcı (RGB, filtre yok) ---------- */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixelAt) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixelAt(x, y);
      raw[o++] = r;
      raw[o++] = g;
      raw[o++] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/* ---------- Uygulama ikonları: dans eden Başkan ----------
 * Android, uygulama açılırken ikonu manifest'teki background_color üzerinde gösterir.
 * Arka plan aynı renk olsun ki açılış ekranında ayrı bir kare görünmesin. */
const APP_BG = "#0b0b1e"; // manifest.webmanifest background_color ile aynı
const GRID = 28; // figür (24×20) bu karenin ortasına konur

function danceGrid(map) {
  const grid = Array.from({ length: GRID }, () => Array.from({ length: GRID }, () => rgb(APP_BG)));
  const ox = Math.floor((GRID - DANCE_W) / 2);
  const oy = Math.floor((GRID - DANCE_H) / 2);
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = DANCE_PAL[row[x]];
      if (c) grid[oy + y][ox + x] = rgb(c);
    }
  });
  return grid;
}

/** Figürü `size` boyutlu karede, kenarlarda `padRatio` oranında boşlukla en yakın komşu ölçekleyerek çizer. */
function icon(size, padRatio) {
  const grid = danceGrid(DANCE_ICON);
  const inner = Math.floor((size * (1 - 2 * padRatio)) / GRID) * GRID;
  const off = Math.floor((size - inner) / 2);
  const scale = inner / GRID;
  const bg = rgb(APP_BG);
  return png(size, (x, y) => {
    const gx = Math.floor((x - off) / scale);
    const gy = Math.floor((y - off) / scale);
    return gx >= 0 && gy >= 0 && gx < GRID && gy < GRID ? grid[gy][gx] : bg;
  });
}

out("icon-192.png", icon(192, 0));
out("icon-512.png", icon(512, 0));
// Maskelenebilir ikon: Android ikonu daire/kare kırpabilir; figür güvenli bölgede kalsın diye kenar boşluklu
out("icon-maskable-512.png", icon(512, 0.1));
out("apple-touch-icon.png", icon(180, 0.04));

/** Kare piksel haritasını SVG dikdörtgenlerine çevirir (aynı renkteki yan yana pikseller birleşir). */
function svgRects(map, ox, oy) {
  const parts = [];
  map.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = DANCE_PAL[row[x]];
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (c) parts.push(`<rect x="${ox + x}" y="${oy + y}" width="${end - x + 0.02}" height="1.02" fill="${c}"/>`);
      x = end;
    }
  });
  return parts.join("");
}

const ox = Math.floor((GRID - DANCE_W) / 2);
const oy = Math.floor((GRID - DANCE_H) / 2);
out(
  "favicon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" width="256" height="256" shape-rendering="crispEdges">` +
    `<title>Başkan Dedi Ki</title><rect width="${GRID}" height="${GRID}" rx="3" fill="${APP_BG}"/>${svgRects(DANCE_ICON, ox, oy)}</svg>\n`,
);

/* Açılış animasyonu (index.html, uygulama yüklenirken): 4 kare, her biri sırayla görünür. */
const FRAME_S = 0.26;
const total = (FRAME_S * DANCE_FRAMES.length).toFixed(2);
const frames = DANCE_FRAMES.map((m, i) => `<g style="animation-delay:-${(total - i * FRAME_S).toFixed(2)}s">${svgRects(m, 0, 0)}</g>`).join("");
out(
  "dance.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DANCE_W} ${DANCE_H}" width="${DANCE_W * 6}" height="${DANCE_H * 6}" shape-rendering="crispEdges">` +
    `<title>Dans eden Başkan (parodi)</title>` +
    `<style>g{opacity:0;animation:f ${total}s steps(1,end) infinite}@keyframes f{0%{opacity:1}${100 / DANCE_FRAMES.length}%{opacity:0}}` +
    `@media (prefers-reduced-motion:reduce){g{animation:none}g:first-of-type{opacity:1}}</style>${frames}</svg>\n`,
);
