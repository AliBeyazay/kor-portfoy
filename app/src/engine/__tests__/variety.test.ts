import { describe, expect, it } from "vitest";
import data from "../../data/scenarios.json";
import { generateShocks } from "../events";
import { mulberry32 } from "../rng";
import type { ScenarioFile } from "../types";
import { pickFreshGame, rememberGame, type Recent } from "../variety";

const file = data as unknown as ScenarioFile;

function seeds(start: number) {
  let n = start;
  return () => `t${(n++).toString(36)}seed`;
}

describe("tekrar etmeyen yeni oyun seçimi", () => {
  it("son oynanan senaryoları atlar", () => {
    const recent: Recent = { scenarios: file.scenarios.slice(0, 150).map((s) => s.id), events: [] };
    const rand = mulberry32(1);
    for (let i = 0; i < 30; i++) {
      const { scenario } = pickFreshGame(file.scenarios, recent, rand, seeds(i * 100));
      expect(recent.scenarios).not.toContain(scenario.id);
    }
  });

  it("hepsi oynandıysa yine de bir senaryo seçer", () => {
    const recent: Recent = { scenarios: file.scenarios.map((s) => s.id), events: [] };
    const { scenario } = pickFreshGame(file.scenarios, recent, mulberry32(2), seeds(0));
    expect(file.scenarios).toContain(scenario);
  });

  it("art arda 8 oyunda açıklama tekrarı çok az olur", () => {
    let recent: Recent = { scenarios: [], events: [] };
    const rand = mulberry32(3);
    const next = seeds(0);
    let repeats = 0;
    let total = 0;
    for (let g = 0; g < 8; g++) {
      const { scenario, seed } = pickFreshGame(file.scenarios, recent, rand, next);
      const ids = generateShocks(scenario, seed).map((s) => s.eventId);
      repeats += ids.filter((id) => recent.events.includes(id)).length;
      total += ids.length;
      recent = rememberGame(recent, scenario.id, ids);
    }
    // 50 açıklamadan son 30'u hatırlanıyor; 40 açıklamanın neredeyse hiçbiri tekrar etmemeli
    expect(repeats / total).toBeLessThan(0.1);
  });

  it("geçmiş listeleri sınırlı ve en yeni başta", () => {
    let r: Recent = { scenarios: [], events: [] };
    for (let i = 0; i < 100; i++) r = rememberGame(r, `S-${i}`, [`e${i}`, `e${i + 1}`]);
    expect(r.scenarios).toHaveLength(60);
    expect(r.scenarios[0]).toBe("S-99");
    expect(r.events).toHaveLength(30);
    expect(new Set(r.events).size).toBe(r.events.length);
  });
});
