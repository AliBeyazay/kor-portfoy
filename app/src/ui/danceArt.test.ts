import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DANCE_FRAMES, DANCE_H, DANCE_ICON, DANCE_PAL, DANCE_W } from "./danceArt";

describe("dans eden Başkan", () => {
  it("tüm kareler aynı boyutta ve tüm renkler tanımlı", () => {
    for (const m of [...DANCE_FRAMES, DANCE_ICON]) {
      expect(m).toHaveLength(DANCE_H);
      for (const row of m) {
        expect(row).toHaveLength(DANCE_W);
        for (const ch of row) if (ch !== ".") expect(DANCE_PAL[ch]).toBeDefined();
      }
    }
  });

  it("açılış animasyonu ve favicon üretilmiş (npm run logo)", () => {
    const pub = (n: string) => readFileSync(join(__dirname, "../../public", n), "utf8");
    const dance = pub("dance.svg");
    expect(dance.match(/<g /g)).toHaveLength(DANCE_FRAMES.length);
    expect(pub("favicon.svg")).toContain("<svg");
    expect(pub("../index.html")).toContain('src="./dance.svg"');
  });
});
