import { describe, expect, it } from "vitest";
import data from "../../data/scenarios.json";
import { generateShocks, marketComments } from "../events";
import { MIN_EFFECT, MIN_SHARE, simulateMarket } from "../market";
import { benchmarkValues, newGame, playRound } from "../game";
import { tlPrices } from "../portfolio";
import { newsShocks, worldNews } from "../worldNews";
import { computeScore } from "../score";
import type { ScenarioFile, Targets } from "../types";
import { CFG } from "./fixtures";

const file = data as unknown as ScenarioFile;

/** Senaryo kimliğinden türetilmiş deterministik "oyuncu" (gerçek veride duman testi). */
function plan(seed: number, n: number, rounds: number): Targets[] {
  let x = seed;
  const next = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  return Array.from({ length: rounds }, () => {
    const w = Array.from({ length: n + 1 }, next);
    const sum = w.reduce((a, b) => a + b, 0);
    const pct = w.slice(0, n).map((v) => Math.floor((v / sum) * 100));
    return next() < 0.2 ? pct.map(() => null) : pct;
  });
}

describe("gerçek senaryo havuzu", () => {
  it("şema temel kuralları", () => {
    expect(file.schemaVersion).toBe(1);
    expect(file.scenarios.length).toBeGreaterThanOrEqual(150);
    expect([...file.order].sort()).toEqual(file.scenarios.map((s) => s.id).sort());
    for (const s of file.scenarios) {
      expect(s.assets.length).toBeGreaterThanOrEqual(7);
      expect(s.assets.length).toBeLessThanOrEqual(8);
      expect(s.assets.some((a) => a.assetClass === "petrol")).toBe(true);
      expect(s.assets.some((a) => a.assetClass === "emtia" && a.label === "Emtia")).toBe(true);
      expect(new Set(s.assets.map((a) => a.costProfile)).size).toBe(s.assets.length);
      s.assets.forEach((a, i) => {
        expect(a.assetClass).toBe(s.reveal.assets[i].assetClass);
        expect(a.label.length).toBeGreaterThan(0);
      });
      expect(s.rounds).toBe(16);
      expect(s.cashGrowth).toHaveLength(s.rounds * s.roundDays);
      for (const a of s.assets) expect(CFG.costs[a.costProfile]).toBeDefined();
      for (const series of tlPrices(s)) expect(series.every((v) => Number.isFinite(v) && v > 0)).toBe(true);
    }
  });

  it("her senaryo başkan şoklarıyla baştan sona oynanabilir; benchmark kopyası 100 alır", () => {
    file.scenarios.forEach((real, k) => {
      const n = real.assets.length;
      const shocks = generateShocks(real, `#${k + 1}`);
      const s = simulateMarket(real, [...shocks, ...newsShocks(shocks, worldNews(real, shocks, `#${k + 1}`))], `#${k + 1}`);
      for (const series of tlPrices(s)) expect(series.every((v) => Number.isFinite(v) && v > 0)).toBe(true);
      for (const sh of shocks) expect(marketComments(s, sh, `#${k + 1}`).length).toBeGreaterThan(0);
      const bench = benchmarkValues(s, CFG);
      let st = newGame(s, CFG);
      for (const t of plan(k + 1, n, s.rounds)) st = playRound(st, s, CFG, t, bench);
      const r = computeScore(st.values, bench, s.cashGrowth, CFG.score);
      expect(Number.isFinite(r.rawScore)).toBe(true);
      expect(st.portfolio.cash).toBeGreaterThanOrEqual(0);

      const hold: Targets = s.assets.map(() => null);
      const equal: Targets = s.assets.map(() => 100 / n);
      let copy = newGame(s, CFG);
      for (const t of [equal, ...Array(s.rounds - 1).fill(hold)]) copy = playRound(copy, s, CFG, t, bench);
      expect(computeScore(copy.values, bench, s.cashGrowth, CFG.score).score).toBe(100);
    });
  });

  it("oyun içi tutarlılık: etkilenen varlık açıklamanın yönünde, faizin üstünde/altında gider (TL)", () => {
    let checked = 0;
    file.scenarios.forEach((real, k) => {
      for (const seed of [`a${k}`, `b${k}`, `c${k}`]) {
        const shocks = generateShocks(real, seed);
        const news = worldNews(real, shocks, seed);
        const s = simulateMarket(real, [...shocks, ...newsShocks(shocks, news)], seed);
        const tl = tlPrices(s);
        shocks.forEach((sh, j) => {
          const start = s.historyDays - 1 + sh.afterRound * s.roundDays;
          s.assets.forEach((_, i) => {
            const E = Math.log(1 + sh.realized[i]) + news[j].reduce((sum, h) => sum + Math.log(1 + h.realized[i]), 0);
            if (Math.abs(E) < MIN_EFFECT) return;
            const cash = s.cashGrowth.slice(sh.afterRound * s.roundDays, (sh.afterRound + 1) * s.roundDays).reduce((a, g) => a + Math.log(g), 0);
            const got = Math.log(tl[i][start + s.roundDays] / tl[i][start]) - cash;
            // Başkan bir şey söylediyse yön onunki
            if (sh.realized[i] !== 0) expect(Math.sign(got)).toBe(Math.sign(sh.realized[i]));
            expect(Math.sign(got)).toBe(Math.sign(E));
            expect(Math.abs(got)).toBeGreaterThanOrEqual(MIN_SHARE * Math.abs(E) - 1e-9);
            checked++;
          });
        });
      }
    });
    expect(checked).toBeGreaterThan(1000);
  });
});
