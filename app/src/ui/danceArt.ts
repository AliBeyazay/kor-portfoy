/**
 * Dans eden Başkan (parodi): yumruklar sırayla inip kalkar, gövde iki yana sallanır.
 * Tek kaynak: menüdeki animasyon (pixel.tsx), uygulama ikonları ve açılış animasyonu
 * (scripts/make-logo.mjs) bu veriden üretilir. React'e bağımlı olmamalı.
 */

export const DANCE_PAL: Record<string, string> = {
  H: "#f5c542",
  F: "#ffb07a",
  E: "#1a1a1a",
  N: "#e08a5a",
  M: "#c0504a",
  K: "#3a0a0a",
  S: "#1c2a5a",
  W: "#ffffff",
  R: "#e8303a",
};

const DANCE_BODY = [
  "......HHHHHHHH......",
  ".....HHHHHHHHHH.....",
  ".....HFFFFFFFFHH....",
  ".....FFEFFFFEFFF....",
  ".....FFFFFNFFFFF....",
  ".....FFFMMMMFFFF....",
  "......FFFFFFFFF.....",
  ".......FFFFFFF......",
  "....SSSSWWRWWSSSS...",
  "....SSSSWRRRWSSSS...",
  "....SSSSSRRRSSSSS...",
  "....SSSSSSRSSSSSS...",
  "....SSSSSSRSSSSSS...",
  "....SSSSSSSSSSSSS...",
  "....SSSSSSSSSSSSS...",
  ".....SSSSS.SSSSS....",
  ".....SSSS...SSSS....",
  ".....SSSS...SSSS....",
  ".....SSSS...SSSS....",
  "....KKKKK...KKKKK...",
];

type ArmPose = "up" | "mid" | "down";

/** Kol pikselleri (sol kol; sağ kol aynalanır): [satır, sütun, renk]. */
const ARM: Record<ArmPose, [number, number, string][]> = {
  // yumruk omuz üstünde, dirsek yanda
  up: [[8, 3, "S"], [9, 3, "S"], [9, 2, "S"], [8, 2, "S"], [7, 2, "S"], [6, 2, "S"], [5, 2, "F"], [5, 1, "F"], [4, 1, "F"], [4, 2, "F"]],
  // kol yanda bükük, yumruk göğüs hizasında
  mid: [[8, 3, "S"], [9, 3, "S"], [10, 3, "S"], [10, 2, "S"], [9, 2, "S"], [8, 1, "F"], [8, 2, "F"], [7, 1, "F"], [7, 2, "F"]],
  // yumruk bel hizasında aşağı çekilmiş
  down: [[8, 3, "S"], [9, 3, "S"], [10, 3, "S"], [11, 3, "S"], [11, 2, "S"], [12, 2, "S"], [13, 2, "F"], [13, 1, "F"], [14, 1, "F"], [14, 2, "F"]],
};

function danceFrame(left: ArmPose, right: ArmPose, sway: -1 | 0 | 1, mouthOpen: boolean): string[] {
  const W = DANCE_BODY[0].length;
  const rows = DANCE_BODY.map((r) => r.split(""));
  if (mouthOpen) rows[5][9] = rows[5][10] = "K";
  for (const [y, x, c] of ARM[left]) rows[y][x] = c;
  for (const [y, x, c] of ARM[right]) rows[y][W - 1 - x] = c; // sağ kol: aynalı
  // Gövde sallanması: tüm resmi bir piksel sola/sağa kaydır (2 piksel kenar payıyla)
  return rows.map((r) => {
    const line = ".." + r.join("") + "..";
    return sway === 0 ? line : sway < 0 ? line.slice(1) + "." : "." + line.slice(0, -1);
  });
}

/** 4 karelik dans döngüsü: sol yumruk yukarı → ortada → sağ yumruk yukarı → ortada. */
export const DANCE_FRAMES = [
  danceFrame("up", "down", -1, true),
  danceFrame("mid", "mid", 0, false),
  danceFrame("down", "up", 1, true),
  danceFrame("mid", "mid", 0, false),
];

/** Uygulama ikonunda kullanılan duruş: iki yumruk havada. */
export const DANCE_ICON = danceFrame("up", "up", 0, true);

export const DANCE_W = DANCE_FRAMES[0][0].length;
export const DANCE_H = DANCE_FRAMES[0].length;
