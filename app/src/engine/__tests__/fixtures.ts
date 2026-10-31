import costs from "../../config/costs.json";
import type { GameConfig, Scenario } from "../types";

export const CFG: GameConfig = costs as GameConfig;

/** Basit, elle kontrol edilebilir sentetik senaryo: 90 geçmiş + 30 oyun günü. */
export function makeScenario(opts: { drift?: number[]; usd?: boolean[]; fxDrift?: number; rate?: number } = {}): Scenario {
  const drift = opts.drift ?? [0.002, -0.001, 0.0005, 0.003];
  const usd = opts.usd ?? [false, true, false, true];
  const n = 120;
  const t0 = 89;
  const wave = (i: number, k: number) => 1 + drift[k] * (i - t0) + 0.01 * Math.sin(i * (k + 1));
  const fx = Array.from({ length: n }, (_, i) => 100 * (1 + (opts.fxDrift ?? 0.001) * (i - t0)));
  const profiles = ["bist_hisse", "altin", "doviz", "kripto"];
  const classes = ["hisse", "altin", "doviz", "kripto"] as const;
  return {
    id: "TEST-1",
    historyDays: 90,
    rounds: 6,
    roundDays: 5,
    assets: drift.map((_, k) => {
      const raw = Array.from({ length: n }, (_, i) => wave(i, k));
      return {
        slot: "ABCD"[k],
        assetClass: classes[k],
        label: classes[k],
        hint: "",
        costProfile: profiles[k],
        currency: usd[k] ? "USD" : "TRY",
        close: raw.map((v) => (v / raw[t0]) * 100),
        filled: [],
      };
    }),
    fx: { USDTRY: fx },
    cashGrowth: Array.from({ length: 30 }, (_, k) => ((k + 1) % 5 === 1 ? (1 + (opts.rate ?? 0.4) / 365) ** 3 : 1 + (opts.rate ?? 0.4) / 365)),
    meta: { regime: "karisik", stress: 0.5, easyToRecognize: false, famousPeriods: [], flags: [] },
    reveal: {
      startDate: "2020-01-01",
      playStartDate: "2020-05-06",
      endDate: "2020-06-16",
      assets: [
        { slot: "A", assetClass: "hisse", name: "X", symbol: "X", source: "test" },
        { slot: "B", assetClass: "altin", name: "Y", symbol: "Y", source: "test" },
        { slot: "C", assetClass: "doviz", name: "Z", symbol: "Z", source: "test" },
        { slot: "D", assetClass: "kripto", name: "W", symbol: "W", source: "test" },
      ],
      fxLevels: { start: 7, end: 7.2 },
      cashRateAnnual: { start: 0.4, end: 0.4 },
      note: "",
      noteReviewed: false,
    },
  };
}
