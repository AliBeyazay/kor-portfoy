import { portfolioValue, rebalance, tlPrices } from "./portfolio";
import type { CostProfile, GameConfig, GameState, Portfolio, Scenario, Targets } from "./types";

export function playDays(s: Scenario): number {
  return s.rounds * s.roundDays;
}

/** Fiyat dizilerinde şu anki karar gününün indeksi. */
export function decisionIndex(s: Scenario, round: number): number {
  return s.historyDays - 1 + round * s.roundDays;
}

function costsFor(s: Scenario, cfg: GameConfig): CostProfile[] {
  return s.assets.map((a) => {
    const c = cfg.costs[a.costProfile];
    if (!c) throw new Error(`Maliyet profili yok: ${a.costProfile}`);
    return c;
  });
}

/** Portföyü `days` gün ilerletir; nakit faizi uygular, günlük değerleri döndürür. */
function advance(p: Portfolio, s: Scenario, prices: number[][], fromDay: number, days: number) {
  let portfolio = p;
  const values: number[] = [];
  for (let k = fromDay + 1; k <= fromDay + days; k++) {
    portfolio = { cash: portfolio.cash * s.cashGrowth[k - 1], units: portfolio.units };
    const idx = s.historyDays - 1 + k;
    values.push(portfolioValue(portfolio, prices.map((series) => series[idx])));
  }
  return { portfolio, values };
}

export function newGame(s: Scenario, cfg: GameConfig): GameState {
  return {
    scenarioId: s.id,
    round: 0,
    portfolio: { cash: cfg.initialCash, units: s.assets.map(() => 0) },
    values: [cfg.initialCash],
    rounds: [],
    totalCost: 0,
    finished: false,
  };
}

/**
 * Bir turu oynar: karar gününün kapanışında hedeflere göre işlem yapar,
 * ardından `roundDays` gün ilerler. Saf fonksiyon: girdiyi değiştirmez.
 */
export function playRound(state: GameState, s: Scenario, cfg: GameConfig, targets: Targets, bench?: number[]): GameState {
  if (state.finished) throw new Error("Oyun bitti");
  if (state.scenarioId !== s.id) throw new Error("Senaryo uyuşmuyor");
  const prices = tlPrices(s);
  const d = decisionIndex(s, state.round);
  const today = prices.map((series) => series[d]);
  const { portfolio, trades, cost } = rebalance(state.portfolio, targets, today, costsFor(s, cfg), cfg.minTradeFraction);
  const startDay = state.round * s.roundDays;
  const adv = advance(portfolio, s, prices, startDay, s.roundDays);
  const benchPath = bench ?? benchmarkValues(s, cfg);
  const round = state.round + 1;
  return {
    ...state,
    round,
    portfolio: adv.portfolio,
    values: [...state.values, ...adv.values],
    rounds: [
      ...state.rounds,
      {
        round,
        targets: targets.slice(),
        trades,
        cost,
        valueStart: state.values[startDay],
        valueEnd: adv.values[adv.values.length - 1],
        benchStart: benchPath[startDay],
        benchEnd: benchPath[startDay + s.roundDays],
      },
    ],
    totalCost: state.totalCost + cost,
    finished: round >= s.rounds,
  };
}

/**
 * Benchmark: ilk karar gününde 4 varlığa %25'er, aynı işlem maliyetleriyle;
 * sonra hiç dokunulmaz. values[0] = başlangıç nakdi.
 */
export function benchmarkValues(s: Scenario, cfg: GameConfig): number[] {
  const prices = tlPrices(s);
  const d = decisionIndex(s, 0);
  const n = s.assets.length;
  const start: Portfolio = { cash: cfg.initialCash, units: s.assets.map(() => 0) };
  const { portfolio } = rebalance(
    start,
    s.assets.map(() => 100 / n),
    prices.map((series) => series[d]),
    costsFor(s, cfg),
    0,
  );
  return [cfg.initialCash, ...advance(portfolio, s, prices, 0, playDays(s)).values];
}
