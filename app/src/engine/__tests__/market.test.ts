import { describe, expect, it } from "vitest";
import { generateShocks, type Shock } from "../events";
import { benchmarkValues, newGame, playRound } from "../game";
import { DAILY_VOL, DAY_WEIGHTS, MIN_SHARE, RISK_PREMIUM, simulateMarket } from "../market";
import { tlPrices } from "../portfolio";
import { computeScore } from "../score";
import type { Targets } from "../types";
import { CFG, makeScenario } from "./fixtures";

const s = makeScenario();
const t0 = s.historyDays - 1;
const tl = (sc: typeof s) => tlPrices(sc);
/** r. turun (1..) TL log getirisi. */
const roundRet = (sc: typeof s, i: number, r: number) => {
  const p = tl(sc)[i];
  return Math.log(p[t0 + r * sc.roundDays] / p[t0 + (r - 1) * sc.roundDays]);
};
/** r. turda nakdin log büyümesi. */
const cashRet = (sc: typeof s, r: number) => sc.cashGrowth.slice((r - 1) * sc.roundDays, r * sc.roundDays).reduce((a, g) => a + Math.log(g), 0);

describe("oyun piyasası (simulateMarket)", () => {
  const shock: Shock = { afterRound: 2, eventId: "t", text: "t", realized: [-0.1, 0.2, 0, 0] };
  const out = simulateMarket(s, [shock], "seed");

  it("geçmiş gerçek veri olarak kalır, uzunluk değişmez, girdi değişmez", () => {
    for (let i = 0; i < s.assets.length; i++) {
      expect(out.assets[i].close).toHaveLength(s.assets[i].close.length);
      expect(out.assets[i].close.slice(0, t0 + 1)).toEqual(s.assets[i].close.slice(0, t0 + 1));
    }
    expect(s.assets[0].close).toEqual(makeScenario().assets[0].close);
  });

  it("aynı tohum aynı fiyatlar; farklı tohum farklı gürültü", () => {
    expect(simulateMarket(s, [shock], "seed")).toEqual(out);
    expect(simulateMarket(s, [shock], "baska").assets[0].close).not.toEqual(out.assets[0].close);
  });

  it("açıklama sonraki turu açıklamanın yönünde ve en az %60'ı kadar etkiler (oyuncunun gördüğü TL fiyatı)", () => {
    [-0.1, 0.2].forEach((R, i) => {
      const E = Math.log(1 + R);
      const got = roundRet(out, i, 3);
      expect(Math.sign(got)).toBe(Math.sign(E));
      expect(Math.abs(got)).toBeGreaterThanOrEqual(MIN_SHARE * Math.abs(E) - 1e-12);
      expect(Math.abs(got - E)).toBeLessThanOrEqual(0.03);
    });
  });

  it("küçük bir 'düşer' bile faiz ve risk primine rağmen TL fiyatında düşüş olarak görünür", () => {
    const small = simulateMarket(s, [{ afterRound: 1, eventId: "t", text: "t", realized: [-0.003, -0.003, -0.003, -0.003] }], "kucuk");
    s.assets.forEach((_, i) => expect(roundRet(small, i, 2)).toBeLessThanOrEqual(MIN_SHARE * Math.log(0.997) + 1e-12));
  });

  it("etkinin çoğu ilk günde fiyatlanır", () => {
    expect(DAY_WEIGHTS.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(DAY_WEIGHTS[0]).toBe(Math.max(...DAY_WEIGHTS));
  });

  it("açıklamasız turlarda varlık faize yakın gider: sapma küçük gürültüyle sınırlı", () => {
    for (let r = 1; r <= s.rounds; r++) {
      if (r === 3) continue;
      s.assets.forEach((a, i) => {
        const vol = DAILY_VOL[a.costProfile as keyof typeof DAILY_VOL];
        // tur gürültüsünün %30'u kalır: 5 günlük σ√5'in 0,3'ü; 4σ sınırı
        expect(Math.abs(roundRet(out, i, r) - cashRet(out, r) - 5 * RISK_PREMIUM)).toBeLessThanOrEqual(4 * 0.3 * vol * Math.sqrt(5));
      });
    }
  });

  it("açıklama yokken varlıklar oyun boyu nakit + risk primi kadar kazanır (küçük sapmayla)", () => {
    const quiet = simulateMarket(s, [], "q");
    const cash = s.cashGrowth.reduce((a, g) => a + Math.log(g), 0);
    s.assets.forEach((_, i) => {
      const p = tl(quiet)[i];
      expect(Math.abs(Math.log(p[p.length - 1] / p[t0]) - cash - RISK_PREMIUM * s.cashGrowth.length)).toBeLessThan(0.05);
    });
  });

  it("şoklu senaryoda benchmark kopyası yine 100 alır", () => {
    const sim = simulateMarket(s, generateShocks(s, "seed"), "seed");
    const bench = benchmarkValues(sim, CFG);
    let st = newGame(sim, CFG);
    for (const t of [[25, 25, 25, 25], ...Array(5).fill([null, null, null, null])] as Targets[]) st = playRound(st, sim, CFG, t, bench);
    expect(computeScore(st.values, bench, sim.cashGrowth, CFG.score).score).toBe(100);
  });
});
