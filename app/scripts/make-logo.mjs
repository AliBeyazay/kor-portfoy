// Logo, favicon ve uygulama ikonlarını src/ui/logoArt.ts'ten üretir: npm run logo
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { buildLogoPixels, buildLogoSvg, LOGO_BG, LOGO_SIZE } from "../src/ui/logoArt.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (name, data) => {
  writeFileSync(join(root, "public", name), data);
  console.log(`public/${name} yazıldı (${data.length} bayt)`);
};

const svg = buildLogoSvg();
out("logo.svg", svg);
out("favicon.svg", svg);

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

const bg = [parseInt(LOGO_BG.slice(1, 3), 16), parseInt(LOGO_BG.slice(3, 5), 16), parseInt(LOGO_BG.slice(5, 7), 16)];

/** Logoyu `size` boyutlu karede, kenarlarda `pad` piksel boşlukla en yakın komşu ölçekleyerek çizer. */
function icon(size, padRatio, border) {
  const grid = buildLogoPixels(border);
  const inner = Math.floor((size * (1 - 2 * padRatio)) / LOGO_SIZE) * LOGO_SIZE;
  const off = Math.floor((size - inner) / 2);
  const scale = inner / LOGO_SIZE;
  return png(size, (x, y) => {
    const gx = Math.floor((x - off) / scale);
    const gy = Math.floor((y - off) / scale);
    return gx >= 0 && gy >= 0 && gx < LOGO_SIZE && gy < LOGO_SIZE ? grid[gy][gx] : bg;
  });
}

out("icon-192.png", icon(192, 0, true));
out("icon-512.png", icon(512, 0, true));
// Maskelenebilir ikon: Android ikonu daire/kare kırpabilir; logo güvenli bölgede kalsın diye kenar boşluklu
out("icon-maskable-512.png", icon(512, 0.12, false));
out("apple-touch-icon.png", icon(180, 0.06, false));
