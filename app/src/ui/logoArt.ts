/**
 * "Başkan Dedi Ki" logosu: 32×32 piksel parodi başkan karikatürü + iki yanda mum grafikleri.
 * Tek kaynak: hem menüdeki logo hem favicon bu veriden üretilir (scripts/make-logo.mjs).
 * Not: Gerçek bir kişinin karikatürüdür; oyun içi parodiyle aynı çerçevede kullanılır.
 */

export const LOGO_SIZE = 32;

const RAW = [
  "................................",
  "...........HHHHHHHHHH...........",
  ".........HHHHHHHHHHHHHHH........",
  "........HHHHHHHHHHHHHHHHHH......",
  ".......HHHHHHHHHHHHHHHHHHHHH....",
  ".......HHhhhhhHHHHHHHHHHHHHHH...",
  ".......HHFFFFFFhhhhHHHHHHHHH....",
  ".......HFFFFFFFFFFFFhhhHHHH.....",
  ".......HFFFFFFFFFFFFFFFFHH......",
  ".......FFFFFFFFFFFFFFFFFFF......",
  ".......FFKKKKFFFFFKKKKFFFF......",
  ".......FFWEEFFFFFFWEEFFFFF......",
  "......fFFFFFFFFFFFFFFFFFFFf.....",
  "......fFFFFFFFFfFFFFFFFFFFf.....",
  ".......FFFFFFFFffFFFFFFFFF......",
  ".......FFFFFKKKKKKKFFFFFFF......",
  ".......FFFFFKMMMMMKFFFFFFF......",
  ".......FFFFFKMTTTMKFFFFFFF......",
  ".......FFFFFFKKKKKFFFFFFFF......",
  "........FFFFFFFFFFFFFFFFF.......",
  ".........fFFFFFFFFFFFFFFf.......",
  "...........ffFFFFFFFFff.........",
  ".............FFFFFFFF...........",
  ".......SSSSSWWWWWWWWWWSSSSS.....",
  "......SSSSSSSWWWRRWWWSSSSSSS....",
  ".....SSSSSSSSSWWRRWWSSSSSSSSS...",
  "....SSSSSSSSSSSWRRWSSSSSSSSSSS..",
  "....SSSSSSSSSSSSRRRSSSSSSSSSSS..",
  "....SSSSSSSSSSSSRRRSSSSSSSSSSS..",
  "....SSSSSSSSSSSSRRRRSSSSSSSSSS..",
  "....SSSSSSSSSSSSSRRSSSSSSSSSSS..",
  "....SSSSSSSSSSSSSSSSSSSSSSSSSS..",
];

/** Satırlar tam 32 karaktere normalize edilir (elle çizimde kayma olmasın). */
export const LOGO_MAP: string[] = RAW.map((r) => r.padEnd(LOGO_SIZE, ".").slice(0, LOGO_SIZE));

export const LOGO_PALETTE: Record<string, string> = {
  H: "#f5c542",
  h: "#d9a21f",
  F: "#ffb07a",
  f: "#e08a5a",
  K: "#3a1c0a",
  W: "#ffffff",
  E: "#1a1a1a",
  M: "#5a1a1a",
  T: "#e8303a",
  S: "#1c2a5a",
  R: "#e8303a",
};

/** Arka plandaki mum çubukları: [x, gövdeÜst, gövdeBoy, fitilÜst, fitilBoy, renk] */
const CANDLES: [number, number, number, number, number, string][] = [
  [1, 14, 6, 11, 12, "#e8303a"],
  [3, 10, 6, 7, 11, "#4be36b"],
  [5, 6, 5, 4, 9, "#4be36b"],
  [26, 8, 5, 6, 9, "#4be36b"],
  [28, 12, 6, 9, 11, "#e8303a"],
  [30, 16, 5, 13, 9, "#e8303a"],
];

/** Logoyu bağımsız bir SVG metni olarak üretir (favicon ve menü için). */
export function buildLogoSvg(): string {
  const parts: string[] = [];
  parts.push(`<rect width="32" height="32" rx="3" fill="#12123a"/>`);
  parts.push(`<rect x="0.5" y="0.5" width="31" height="31" rx="3" fill="none" stroke="#ffd23f" stroke-width="1"/>`);
  for (const [x, by, bh, wy, wh, c] of CANDLES) {
    parts.push(`<rect x="${x}" y="${wy}" width="1" height="${wh}" fill="${c}" opacity="0.55"/>`);
    parts.push(`<rect x="${x}" y="${by}" width="1" height="${bh}" fill="${c}"/>`);
  }
  // Aynı renkteki yan yana pikseller tek dikdörtgende birleştirilir (dosya küçük kalsın)
  LOGO_MAP.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = LOGO_PALETTE[row[x]];
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (c) parts.push(`<rect x="${x}" y="${y}" width="${end - x + 0.02}" height="1.02" fill="${c}"/>`);
      x = end;
    }
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="256" height="256" shape-rendering="crispEdges">` +
    `<title>Başkan Dedi Ki</title>${parts.join("")}</svg>\n`
  );
}
