import { describe, expect, it } from "vitest";
import { generateShocks } from "../events";
import { NEWS_PER_SHOCK, newsShocks, WORLD_NEWS, worldNews } from "../worldNews";
import { makeScenario } from "./fixtures";

const s = makeScenario();

describe("dünya gündemi", () => {
  it("her açıklamaya farklı bölgelerden manşetler; oyunda tekrar yok", () => {
    const shocks = generateShocks(s, "x");
    const news = worldNews(s, shocks, "x");
    expect(news).toHaveLength(shocks.length);
    for (const set of news) {
      expect(set).toHaveLength(NEWS_PER_SHOCK);
      expect(new Set(set.map((h) => h.region)).size).toBe(NEWS_PER_SHOCK);
    }
    const all = news.flat().map((h) => h.text);
    expect(new Set(all).size).toBe(all.length);
  });

  it("aynı tohum aynı manşetleri verir", () => {
    const shocks = generateShocks(s, "#7");
    expect(worldNews(s, shocks, "#7")).toEqual(worldNews(s, shocks, "#7"));
  });

  it("her manşetin etkisi var ve Başkan açıklamalarından küçük", () => {
    for (const h of WORLD_NEWS) {
      const vals = Object.values(h.effects);
      expect(vals.length).toBeGreaterThan(0);
      vals.forEach((v) => expect(Math.abs(v)).toBeLessThanOrEqual(0.04));
    }
    const shocks = generateShocks(s, "etki");
    const news = worldNews(s, shocks, "etki");
    news.flat().forEach((n) => {
      expect(n.realized).toHaveLength(s.assets.length);
      n.realized.forEach((r) => expect(Math.abs(r)).toBeLessThanOrEqual(0.04 * 1.2 * 1.1 + 1e-9));
    });
  });

  it("haber, Başkan'ın aynı varlık için söylediğine ters düşmez", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const shocks = generateShocks(s, seed);
      worldNews(s, shocks, seed).forEach((set, k) =>
        set.forEach((n) => n.realized.forEach((v, i) => expect(v * shocks[k].realized[i]).toBeGreaterThanOrEqual(0))),
      );
    }
  });

  it("haber şokları açıklamayla aynı tura uygulanır", () => {
    const shocks = generateShocks(s, "tur");
    const ns = newsShocks(shocks, worldNews(s, shocks, "tur"));
    expect(ns).toHaveLength(shocks.length * NEWS_PER_SHOCK);
    expect(ns.map((x) => x.afterRound)).toEqual(shocks.flatMap((sh) => Array(NEWS_PER_SHOCK).fill(sh.afterRound)));
  });

  it("GIDA haberleri Emtia'yı etkiler: gıda fiyatı artarsa emtia artar", () => {
    const food = WORLD_NEWS.filter((h) => h.region === "GIDA");
    expect(food.length).toBeGreaterThanOrEqual(5);
    food.forEach((h) => expect(h.effects.emtia).toBeDefined());
    const up = food.find((h) => h.text.includes("Kuraklık"))!;
    expect(up.effects.emtia).toBeGreaterThan(0);
  });

  it("havuz en uzun oyuna (15 açıklama) tekrarsız yeter", () => {
    expect(new Set(WORLD_NEWS.map((h) => h.text)).size).toBe(WORLD_NEWS.length);
    expect(WORLD_NEWS.length).toBeGreaterThanOrEqual(15 * NEWS_PER_SHOCK);
  });
});
