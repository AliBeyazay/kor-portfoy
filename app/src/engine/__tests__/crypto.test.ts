import { describe, expect, it } from "vitest";
import data from "../../data/scenarios.json";
import { withCrypto, withCryptoFile } from "../crypto";
import { generateShocks } from "../events";
import { benchmarkValues, newGame, playRound } from "../game";
import { simulateMarket } from "../market";
import { tlPrices } from "../portfolio";
import { computeScore } from "../score";
import type { ScenarioFile, Targets } from "../types";
import { CFG } from "./fixtures";

const file = data as unknown as ScenarioFile;

describe("her oyunda Kripto Para", () => {
  const out = withCryptoFile(file);

  it("her senaryoda tam bir kripto varlığı var; kriptolu senaryolar aynen kalır", () => {
    out.scenarios.forEach((s, k) => {
      const orig = file.scenarios[k];
      expect(s.assets.filter((a) => a.costProfile === "kripto")).toHaveLength(1);
      expect(new Set(s.assets.map((a) => a.slot)).size).toBe(s.assets.length);
      expect(s.reveal.assets).toHaveLength(s.assets.length);
      if (orig.assets.some((a) => a.costProfile === "kripto")) expect(s).toBe(orig);
      else {
        expect(s.assets).toHaveLength(orig.assets.length + 1);
        const c = s.assets[s.assets.length - 1];
        expect(c.close).toHaveLength(orig.assets[0].close.length);
        expect(c.close[s.historyDays - 1]).toBeCloseTo(100, 9);
        expect(c.label).toBe("Kripto Para");
      }
    });
    // eskiden 7 varlıklı olanlar artık 8
    expect(out.scenarios.every((s) => s.assets.length === 8)).toBe(true);
  });

  it("deterministik: aynı senaryo aynı kripto geçmişi", () => {
    const s = file.scenarios.find((x) => !x.assets.some((a) => a.costProfile === "kripto"))!;
    expect(withCrypto(s)).toEqual(withCrypto(s));
  });

  it("eklenen kriptoyla oyun baştan sona oynanır; benchmark kopyası 100 alır", () => {
    out.scenarios
      .filter((s, k) => s !== file.scenarios[k])
      .forEach((real, k) => {
        const s = simulateMarket(real, generateShocks(real, `k${k}`), `k${k}`);
        for (const series of tlPrices(s)) expect(series.every((v) => Number.isFinite(v) && v > 0)).toBe(true);
        const bench = benchmarkValues(s, CFG);
        const n = s.assets.length;
        let st = newGame(s, CFG);
        for (const t of [s.assets.map(() => 100 / n), ...Array(s.rounds - 1).fill(s.assets.map(() => null))] as Targets[]) st = playRound(st, s, CFG, t, bench);
        expect(computeScore(st.values, bench, s.cashGrowth, CFG.score).score).toBe(100);
      });
  });
});
