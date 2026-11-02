/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLogoSvg, LOGO_MAP, LOGO_PALETTE, LOGO_SIZE } from "./logoArt";

describe("logo", () => {
  it("32×32 ve tüm renkler tanımlı", () => {
    expect(LOGO_MAP).toHaveLength(LOGO_SIZE);
    LOGO_MAP.forEach((row) => {
      expect(row).toHaveLength(LOGO_SIZE);
      for (const ch of row) if (ch !== ".") expect(LOGO_PALETTE[ch]).toBeDefined();
    });
  });

  it("public/logo.svg güncel (npm run logo)", () => {
    const svg = buildLogoSvg();
    expect(readFileSync(join(__dirname, "../../public/logo.svg"), "utf8")).toBe(svg);
    expect(svg.length).toBeLessThan(20000);
  });
});
