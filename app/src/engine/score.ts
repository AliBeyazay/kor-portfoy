/**
 * Skor modülü — saf fonksiyonlar.
 *
 *   e_t   = r_t − c_t                         (nakde göre fazla günlük getiri)
 *   S     = √N · ortalama(e) / max(std(e), σ_min)
 *   MDD   = max_t (1 − V_t / max_{s≤t} V_s)
 *   Q     = S − κ · MDD
 *   Skor  = kırp(taban + ölçek · (Q_oyuncu − Q_benchmark), min, max)
 *
 * Benchmark'ı birebir kopyalayan oyuncu tam `taban` (100) alır.
 */
import type { ScoreParams } from "./types";

export function dailyReturns(values: number[]): number[] {
  const out: number[] = [];
  for (let t = 1; t < values.length; t++) out.push(values[t] / values[t - 1] - 1);
  return out;
}

/** cashGrowth[k-1] = gün k-1 → k nakit çarpanı. */
export function excessReturns(values: number[], cashGrowth: number[]): number[] {
  if (values.length - 1 > cashGrowth.length) throw new Error("Nakit serisi kısa");
  return dailyReturns(values).map((r, i) => r - (cashGrowth[i] - 1));
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

/** Örneklem standart sapması (n − 1). */
export function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export function sharpeLike(excess: number[], sigmaMin: number): number {
  if (!excess.length) return 0;
  return (Math.sqrt(excess.length) * mean(excess)) / Math.max(stdev(excess), sigmaMin);
}

export function maxDrawdown(values: number[]): number {
  let peak = -Infinity;
  let mdd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    mdd = Math.max(mdd, 1 - v / peak);
  }
  return mdd;
}

export interface Quality {
  sharpe: number;
  mdd: number;
  q: number;
  totalReturn: number;
}

export function quality(values: number[], cashGrowth: number[], p: ScoreParams): Quality {
  const sharpe = sharpeLike(excessReturns(values, cashGrowth), p.sigmaMin);
  const mdd = maxDrawdown(values);
  return { sharpe, mdd, q: sharpe - p.kappa * mdd, totalReturn: values[values.length - 1] / values[0] - 1 };
}

export interface ScoreResult {
  score: number;
  /** Kırpma ve yuvarlama öncesi değer. */
  rawScore: number;
  player: Quality;
  bench: Quality;
  cashReturn: number;
}

export function computeScore(player: number[], bench: number[], cashGrowth: number[], p: ScoreParams): ScoreResult {
  if (player.length !== bench.length) throw new Error("Portföy ve benchmark uzunlukları farklı");
  const pq = quality(player, cashGrowth, p);
  const bq = quality(bench, cashGrowth, p);
  const rawScore = p.base + p.scale * (pq.q - bq.q);
  const score = Math.min(p.max, Math.max(p.min, Math.round(rawScore)));
  const cashReturn = cashGrowth.slice(0, player.length - 1).reduce((a, g) => a * g, 1) - 1;
  return { score, rawScore, player: pq, bench: bq, cashReturn };
}
