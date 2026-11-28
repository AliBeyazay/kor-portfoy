import { describe, expect, it } from "vitest";
import { commentWasRight, EVENTS, FIRMS, generateShocks, marketComments, playerComment, type Shock } from "../events";
import { makeScenario } from "./fixtures";

const s = makeScenario();

describe("başkan açıklamaları", () => {
  it("aynı tohum aynı açıklamaları verir; farklı tohum farklı", () => {
    expect(generateShocks(s, "#5")).toEqual(generateShocks(s, "#5"));
    const ids = (seed: string) => generateShocks(s, seed).map((x) => x.eventId).join();
    const variants = new Set(["#1", "#2", "#3", "#4", "#5", "#6"].map(ids));
    expect(variants.size).toBeGreaterThan(1);
  });

  it("son tur hariç her turdan sonra bir açıklama, hepsi farklı olay", () => {
    const sh = generateShocks(s, "x");
    expect(sh.map((x) => x.afterRound)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(sh.map((x) => x.eventId)).size).toBe(5);
    sh.forEach((x) => expect(x.realized).toHaveLength(4));
  });

  it("en az 45 benzersiz açıklama; her biri için yorum üretilir", () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(45);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    const keys = new Set(["bist_hisse", "abd_hisse_etf", "altin", "tahvil_etf", "kripto", "doviz", "petrol", "emtia"]);
    for (const ev of EVENTS) {
      Object.keys(ev.effects).forEach((k) => expect(keys.has(k)).toBe(true));
      const sh: Shock = { afterRound: 1, eventId: ev.id, text: ev.text, realized: s.assets.map(() => 0) };
      expect(marketComments(s, sh, "x").length).toBeGreaterThan(0);
    }
  });

  it("petrol açıklamaları petrol varlığını etkiler", () => {
    const oil = makeScenario();
    oil.assets[3].costProfile = "petrol";
    const sh = generateShocks(oil, "petrol-test");
    for (const x of sh) {
      const ev = EVENTS.find((e) => e.id === x.eventId)!;
      if (ev.effects.petrol) expect(x.realized[3]).not.toBe(0);
    }
    const hurmuz: Shock = { afterRound: 1, eventId: "hurmuz", text: "", realized: [0, 0, 0, 0.1] };
    expect(marketComments(oil, hurmuz, "x").some((c) => c.asset === 3 && c.dir === 1)).toBe(true);
  });

  it("etkisi olmayan olay sıfır şok üretir", () => {
    const golf = EVENTS.find((e) => e.id === "golf")!;
    expect(Object.keys(golf.effects)).toHaveLength(0);
  });

  it("açıklama her zaman söylediği yönde etki eder; büyüklük açıklamadakinin 0,72–1,32 katı", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      for (const sh of generateShocks(s, seed)) {
        const ev = EVENTS.find((e) => e.id === sh.eventId)!;
        s.assets.forEach((a, i) => {
          const base = ev.effects[a.costProfile as keyof typeof ev.effects] ?? 0;
          if (base === 0) return expect(sh.realized[i]).toBe(0);
          const k = sh.realized[i] / base;
          expect(k).toBeGreaterThanOrEqual(0.72 - 1e-12);
          expect(k).toBeLessThanOrEqual(1.32 + 1e-12);
        });
      }
    }
  });
});

describe("piyasa yorumları", () => {
  const shocks = generateShocks(s, "yorum-test");

  it("her açıklama için 1–3 yorum, kurgusal kurumlardan, tekrarsız", () => {
    for (const sh of shocks) {
      const cs = marketComments(s, sh, "yorum-test");
      expect(cs.length).toBeGreaterThanOrEqual(1);
      expect(cs.length).toBeLessThanOrEqual(3);
      cs.forEach((c) => expect(FIRMS).toContain(c.firm));
      expect(new Set(cs.map((c) => c.firm)).size).toBe(cs.length);
      cs.forEach((c) => c.asset !== undefined && expect(c.asset).toBeLessThan(s.assets.length));
    }
    expect(marketComments(s, shocks[0], "yorum-test")).toEqual(marketComments(s, shocks[0], "yorum-test"));
  });

  it("oyuncuya gösterilen yorum ana varlığın yönünü söylemez; yön söylerse yanılmaz; üç türü de çıkar", () => {
    const oil = makeScenario();
    oil.assets[3].costProfile = "petrol";
    const kinds = new Set<string>();
    for (let k = 0; k < 60; k++) {
      for (const sc of [s, oil]) {
        for (const sh of generateShocks(sc, `p${k}`)) {
          const c = playerComment(sc, sh, `p${k}`);
          expect(FIRMS).toContain(c.firm);
          expect(c).toEqual(playerComment(sc, sh, `p${k}`));
          const ranked = sh.realized.map((e, i) => ({ e, i })).filter((x) => x.e !== 0).sort((a, b) => Math.abs(b.e) - Math.abs(a.e));
          if (c.dir !== undefined) {
            expect(c.asset).not.toBe(ranked[0]?.i);
            expect(commentWasRight(c, sh)).toBe(true);
            kinds.add("yan");
          } else kinds.add(c.template ?? "olay");
        }
      }
    }
    expect(kinds.has("focus")).toBe(true);
    expect(kinds.has("yan")).toBe(true);
    expect(kinds.has("mixed") || kinds.has("wait")).toBe(true);
  });

  it("etkisiz olayda yönsüz yorum verir", () => {
    const golf: Shock = { afterRound: 1, eventId: "golf", text: "", realized: [0, 0, 0, 0] };
    const cs = marketComments(s, golf, "g");
    expect(cs.length).toBeGreaterThan(0);
    cs.forEach((c) => expect(commentWasRight(c, golf)).toBeNull());
  });
});
