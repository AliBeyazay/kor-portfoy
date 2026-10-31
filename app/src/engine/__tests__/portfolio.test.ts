import { describe, expect, it } from "vitest";
import { currentWeights, portfolioValue, rebalance, tlPrices, validateTargets } from "../portfolio";
import { makeScenario } from "./fixtures";

const C = { commission: 0.001, slippage: 0.0005 };
const costs = [C, C, C, C];
const prices = [100, 50, 200, 10];
const empty = () => ({ cash: 100_000, units: [0, 0, 0, 0] });

describe("tlPrices", () => {
  it("USD varlıkları o günün kuruyla çevirir, TRY varlıklara dokunmaz", () => {
    const s = makeScenario();
    const tl = tlPrices(s);
    for (const i of [0, 50, 119]) {
      expect(tl[0][i]).toBe(s.assets[0].close[i]);
      expect(tl[1][i]).toBeCloseTo((s.assets[1].close[i] * s.fx.USDTRY[i]) / 100, 12);
    }
  });
});

describe("rebalance", () => {
  it("alışta slippage ve komisyonu nakitten düşer", () => {
    const r = rebalance(empty(), [50, 0, 0, 0], prices, costs, 0);
    expect(r.portfolio.units[0]).toBeCloseTo(500, 9);
    const spend = 50_000 * 1.0005 * 1.001;
    expect(r.portfolio.cash).toBeCloseTo(100_000 - spend, 6);
    expect(r.cost).toBeCloseTo(spend - 50_000, 6);
    expect(r.trades).toHaveLength(1);
  });

  it("satışta slippage ve komisyon gelirden düşer", () => {
    const p = { cash: 0, units: [1000, 0, 0, 0] };
    const r = rebalance(p, [0, 0, 0, 0], prices, costs, 0);
    expect(r.portfolio.units[0]).toBe(0);
    expect(r.portfolio.cash).toBeCloseTo(100_000 * 0.9995 * 0.999, 6);
  });

  it("%100 yatırımda nakit asla negatif olmaz; alışlar orantılı küçülür", () => {
    const r = rebalance(empty(), [25, 25, 25, 25], prices, costs, 0);
    expect(r.portfolio.cash).toBeGreaterThanOrEqual(0);
    expect(r.portfolio.cash).toBeLessThan(1e-6);
    const w = currentWeights(r.portfolio, prices);
    w.forEach((x) => expect(x).toBeCloseTo(0.25, 9));
  });

  it("null hedef varlığa dokunmaz", () => {
    const p = { cash: 50_000, units: [300, 0, 0, 0] };
    const r = rebalance(p, [null, 20, 0, 0], prices, costs, 0);
    expect(r.portfolio.units[0]).toBe(300);
    expect(r.trades.every((t) => t.asset !== 0)).toBe(true);
  });

  it("eşikten küçük farkta işlem yapmaz", () => {
    const p = { cash: 74_900, units: [251, 0, 0, 0] }; // A ≈ %25,1
    const r = rebalance(p, [25, null, null, null], prices, costs, 0.005);
    expect(r.trades).toHaveLength(0);
    expect(r.cost).toBe(0);
  });

  it("kaldıraç ve açığa satış yok: birimler negatif olmaz, satış eldekiyle sınırlı", () => {
    const p = { cash: 1000, units: [10, 0, 0, 0] };
    const r = rebalance(p, [0, 100, 0, 0], prices, costs, 0);
    expect(r.portfolio.units.every((u) => u >= 0)).toBe(true);
    expect(portfolioValue(r.portfolio, prices)).toBeLessThan(portfolioValue(p, prices));
  });

  it("girdiyi değiştirmez", () => {
    const p = empty();
    const copy = JSON.parse(JSON.stringify(p));
    rebalance(p, [10, 20, 30, 40], prices, costs, 0);
    expect(p).toEqual(copy);
  });
});

describe("validateTargets", () => {
  it("geçersiz ağırlıkları reddeder", () => {
    expect(() => validateTargets([60, 50, 0, 0], 4)).toThrow();
    expect(() => validateTargets([-1, 0, 0, 0], 4)).toThrow();
    expect(() => validateTargets([NaN, 0, 0, 0], 4)).toThrow();
    expect(() => validateTargets([10, 10, 10], 4)).toThrow();
    expect(() => validateTargets([25, 25, 25, 25], 4)).not.toThrow();
    expect(() => validateTargets([null, null, 100, 0], 4)).not.toThrow();
  });
});
