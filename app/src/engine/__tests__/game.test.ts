import { describe, expect, it } from "vitest";
import { benchmarkValues, newGame, playRound } from "../game";
import { computeScore } from "../score";
import type { GameState, Targets } from "../types";
import { CFG, makeScenario } from "./fixtures";

const s = makeScenario();

function playAll(targets: Targets[]): GameState {
  return targets.reduce((st, t) => playRound(st, s, CFG, t), newGame(s, CFG));
}

const HOLD: Targets = [null, null, null, null];

describe("oyun akışı", () => {
  it("6 tur sonunda biter, 31 günlük değer serisi üretir", () => {
    const st = playAll([[25, 25, 25, 25], HOLD, HOLD, [10, 10, 10, 10], HOLD, [0, 0, 0, 0]]);
    expect(st.finished).toBe(true);
    expect(st.round).toBe(6);
    expect(st.values).toHaveLength(31);
    expect(st.rounds).toHaveLength(6);
    expect(() => playRound(st, s, CFG, HOLD)).toThrow();
  });

  it("tamamen nakitte kalmak yalnızca nakit faizini kazandırır", () => {
    const st = playAll(Array(6).fill([0, 0, 0, 0]));
    const expected = s.cashGrowth.reduce((v, g) => v * g, CFG.initialCash);
    expect(st.values[30]).toBeCloseTo(expected, 6);
    expect(st.totalCost).toBe(0);
  });

  it("benchmark'ı kopyalayan oyuncu birebir aynı değer serisine ve 100 skora ulaşır", () => {
    const st = playAll([[25, 25, 25, 25], HOLD, HOLD, HOLD, HOLD, HOLD]);
    const bench = benchmarkValues(s, CFG);
    st.values.forEach((v, i) => expect(v).toBeCloseTo(bench[i], 6));
    expect(computeScore(st.values, bench, s.cashGrowth, CFG.score).score).toBe(100);
  });

  it("aynı girdi her zaman aynı sonucu verir ve önceki durumu değiştirmez", () => {
    const plan: Targets[] = [[40, 10, 0, 30], [0, 50, 20, 10], HOLD, [25, 25, 25, 25], [100, 0, 0, 0], HOLD];
    const a = playAll(plan);
    const b = playAll(plan);
    expect(a).toEqual(b);

    const st0 = newGame(s, CFG);
    const snapshot = JSON.stringify(st0);
    playRound(st0, s, CFG, [50, 0, 0, 0]);
    expect(JSON.stringify(st0)).toBe(snapshot);
  });

  it("işlemler karar gününün kapanışından yapılır (ileriye bakma yok)", () => {
    // Karar günündeki fiyatı ileriki günlerden bağımsız kılmak için yalnızca oyun günlerini değiştir
    const s2 = makeScenario();
    s2.assets[0].close = s2.assets[0].close.map((v, i) => (i > 89 ? v * 2 : v));
    const a = playRound(newGame(s, CFG), s, CFG, [50, 0, 0, 0]);
    const b = playRound(newGame(s2, CFG), s2, CFG, [50, 0, 0, 0]);
    expect(b.portfolio.units[0]).toBeCloseTo(a.portfolio.units[0], 12);
    expect(b.portfolio.cash).toBeCloseTo(a.portfolio.cash, 12);
  });

  it("tur kaydında tur başı/sonu değerleri ve maliyet tutarlı", () => {
    const st = playAll([[25, 25, 25, 25], [50, 0, 0, 50], HOLD, HOLD, HOLD, HOLD]);
    const r2 = st.rounds[1];
    expect(r2.valueStart).toBe(st.values[5]);
    expect(r2.valueEnd).toBe(st.values[10]);
    expect(r2.cost).toBeGreaterThan(0);
    expect(st.totalCost).toBeCloseTo(st.rounds.reduce((a, r) => a + r.cost, 0), 9);
  });
});
