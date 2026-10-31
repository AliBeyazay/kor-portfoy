import { describe, expect, it } from "vitest";
import { generateShocks } from "../events";
import { NEWS_PER_SHOCK, WORLD_NEWS, worldNews } from "../worldNews";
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

  it("havuz en uzun oyuna (7 açıklama) tekrarsız yeter", () => {
    expect(new Set(WORLD_NEWS.map((h) => h.text)).size).toBe(WORLD_NEWS.length);
    expect(WORLD_NEWS.length).toBeGreaterThanOrEqual(7 * NEWS_PER_SHOCK);
  });
});
