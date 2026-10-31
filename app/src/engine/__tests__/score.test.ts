import { describe, expect, it } from "vitest";
import { computeScore, excessReturns, maxDrawdown, quality, sharpeLike, stdev } from "../score";
import type { ScoreParams } from "../types";

const P: ScoreParams = { sigmaMin: 0.002, kappa: 5, scale: 50, base: 100, min: 0, max: 250 };
const G = Array(30).fill(1.001); // günlük %0,1 nakit
const path = (rs: number[], v0 = 100_000) => rs.reduce((vs, r) => [...vs, vs[vs.length - 1] * (1 + r)], [v0]);
const noisy = (mu: number, amp: number) => Array.from({ length: 30 }, (_, i) => mu + amp * Math.sin(i * 1.7));

describe("yardımcılar", () => {
  it("maksimum drawdown", () => {
    expect(maxDrawdown([100, 120, 90, 130, 117])).toBeCloseTo(0.25, 12);
    expect(maxDrawdown([1, 2, 3])).toBe(0);
    expect(maxDrawdown([100])).toBe(0);
  });

  it("örneklem standart sapması", () => {
    expect(stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(stdev([1])).toBe(0);
  });

  it("σ tabanı sabit getiride patlamayı önler", () => {
    const s = sharpeLike(Array(30).fill(0.001), 0.002);
    expect(s).toBeCloseTo((Math.sqrt(30) * 0.001) / 0.002, 9);
  });

  it("fazla getiri nakit getirisini çıkarır", () => {
    const e = excessReturns(path(Array(30).fill(0.001)), G);
    e.forEach((x) => expect(x).toBeCloseTo(0, 12));
  });
});

describe("computeScore", () => {
  it("benchmark ile aynı seri → tam 100", () => {
    const v = path(noisy(0.002, 0.01));
    expect(computeScore(v, v, G, P).score).toBe(100);
  });

  it("tamamen nakit → Q = 0, NaN üretmez", () => {
    const cash = path(Array(30).fill(0.001));
    const q = quality(cash, G, P);
    expect(q.q).toBeCloseTo(0, 9);
    expect(q.mdd).toBe(0);
    const r = computeScore(cash, cash, G, P);
    expect(Number.isFinite(r.rawScore)).toBe(true);
  });

  it("düşen piyasada nakit, benchmark'ı yener", () => {
    const cash = path(Array(30).fill(0.001));
    const bench = path(noisy(-0.004, 0.012));
    expect(computeScore(cash, bench, G, P).score).toBeGreaterThan(100);
  });

  it("ölçekten bağımsızdır", () => {
    const pl = noisy(0.003, 0.01);
    const bn = noisy(0.001, 0.008);
    const a = computeScore(path(pl), path(bn), G, P);
    const b = computeScore(path(pl, 1_000_000), path(bn, 7), G, P);
    expect(a.rawScore).toBeCloseTo(b.rawScore, 9);
  });

  it("her gün biraz daha fazla getiri skoru düşürmez", () => {
    const base = noisy(0.001, 0.01);
    const bench = path(noisy(0.001, 0.01));
    const lo = computeScore(path(base), bench, G, P).rawScore;
    const hi = computeScore(path(base.map((r) => r + 0.001)), bench, G, P).rawScore;
    expect(hi).toBeGreaterThan(lo);
  });

  it("drawdown cezalandırılır", () => {
    const smooth = path(Array(30).fill(0.002));
    const crash = path([...Array(10).fill(0.004), -0.2, ...Array(19).fill(0.012)]);
    const r = computeScore(crash, smooth, G, P);
    expect(r.player.mdd).toBeCloseTo(0.2, 9);
    expect(r.score).toBeLessThan(100);
  });

  it("skoru [min, max] aralığına kırpar", () => {
    const huge = path(Array(30).fill(0.05));
    const tiny = path(noisy(-0.01, 0.03));
    expect(computeScore(huge, tiny, G, P).score).toBe(250);
    expect(computeScore(tiny, huge, G, P).score).toBe(0);
  });

  it("uzunluk uyuşmazlığında hata verir", () => {
    expect(() => computeScore([1, 2], [1, 2, 3], G, P)).toThrow();
  });
});
