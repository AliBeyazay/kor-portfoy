import type { CostProfile, Portfolio, Scenario, Targets, Trade } from "./types";

/** Her varlığın TL fiyat serisi. USD varlıklar o günün (normalize) USDTRY'si ile çevrilir. */
export function tlPrices(s: Scenario): number[][] {
  const fx = s.fx.USDTRY;
  return s.assets.map((a) => (a.currency === "USD" ? a.close.map((p, i) => (p * fx[i]) / 100) : a.close.slice()));
}

/** İlk karar gününe göre 100'e normalize TL serisi (grafikler için). */
export function tlIndexed(s: Scenario): number[][] {
  const t0 = s.historyDays - 1;
  return tlPrices(s).map((series) => series.map((p) => (p / series[t0]) * 100));
}

export function portfolioValue(p: Portfolio, prices: number[]): number {
  return p.units.reduce((sum, u, i) => sum + u * prices[i], p.cash);
}

export function currentWeights(p: Portfolio, prices: number[]): number[] {
  const v = portfolioValue(p, prices);
  return p.units.map((u, i) => (v > 0 ? (u * prices[i]) / v : 0));
}

export function validateTargets(targets: Targets, n: number): void {
  if (targets.length !== n) throw new Error(`Hedef sayısı ${n} olmalı`);
  let sum = 0;
  for (const t of targets) {
    if (t === null) continue;
    if (!Number.isFinite(t) || t < 0 || t > 100) throw new Error("Ağırlık 0–100 arasında olmalı");
    sum += t;
  }
  if (sum > 100 + 1e-9) throw new Error("Ağırlıkların toplamı 100'ü geçemez");
}

export interface RebalanceResult {
  portfolio: Portfolio;
  trades: Trade[];
  cost: number;
}

/**
 * Hedef ağırlıklara göre al/sat. Önce satışlar, sonra alışlar.
 * Satış: fiyat × (1 − slippage), tutardan komisyon düşülür.
 * Alış: fiyat × (1 + slippage), üstüne komisyon. Nakit yetmezse tüm alışlar orantılı küçültülür.
 * Kaldıraç ve açığa satış yok: birimler ve nakit hiçbir zaman negatif olmaz.
 */
export function rebalance(
  p: Portfolio,
  targets: Targets,
  prices: number[],
  costs: CostProfile[],
  minTradeFraction: number,
): RebalanceResult {
  validateTargets(targets, p.units.length);
  const value = portfolioValue(p, prices);
  const units = p.units.slice();
  let cash = p.cash;
  const trades: Trade[] = [];
  let totalCost = 0;

  const diffs = targets.map((t, i) => {
    if (t === null) return 0;
    const diff = (value * t) / 100 - units[i] * prices[i];
    // Hedef 0 ise kalan her şeyi sat (toz bırakma)
    if (t === 0 && units[i] > 0) return -units[i] * prices[i];
    return Math.abs(diff) < minTradeFraction * value ? 0 : diff;
  });

  diffs.forEach((diff, i) => {
    if (diff >= 0) return;
    const sellUnits = Math.min(units[i], -diff / prices[i]);
    const notional = sellUnits * prices[i];
    const gross = sellUnits * prices[i] * (1 - costs[i].slippage);
    const net = gross * (1 - costs[i].commission);
    units[i] -= sellUnits;
    if (units[i] < 1e-12) units[i] = 0;
    cash += net;
    totalCost += notional - net;
    trades.push({ asset: i, side: "sat", units: sellUnits, notional, cost: notional - net });
  });

  const buyCash = diffs.map((diff, i) => (diff > 0 ? diff * (1 + costs[i].slippage) * (1 + costs[i].commission) : 0));
  const needed = buyCash.reduce((a, b) => a + b, 0);
  const scale = needed > cash ? cash / needed : 1;

  diffs.forEach((diff, i) => {
    if (diff <= 0) return;
    const notional = diff * scale;
    const spend = buyCash[i] * scale;
    units[i] += notional / prices[i];
    cash -= spend;
    totalCost += spend - notional;
    trades.push({ asset: i, side: "al", units: notional / prices[i], notional, cost: spend - notional });
  });

  if (cash < 0) {
    if (cash < -1e-6 * Math.max(1, value)) throw new Error("Nakit negatife düştü");
    cash = 0;
  }
  return { portfolio: { cash, units }, trades, cost: totalCost };
}
