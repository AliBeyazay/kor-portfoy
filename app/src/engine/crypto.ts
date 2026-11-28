/**
 * Kripto Para her oyunda olsun: 2014 öncesi senaryolarda gerçek Bitcoin fiyatı yok
 * (Yahoo'da BTC-USD Eylül 2014'te başlıyor), bu yüzden o senaryolar 7 varlıklıydı.
 * Oyun günlerinin fiyatları zaten simülasyondan geldiği için (bkz. market.ts) eksik
 * senaryolara tohumdan deterministik bir Kripto Para geçmişi eklenir. Herkes aynı
 * senaryoda aynı grafiği görür; multiplayer'da da tutarlıdır.
 */
import { cyrb53, mulberry32 } from "./rng";
import type { Scenario, ScenarioFile } from "./types";

/** Kripto geçmişinin günlük oynaklığı (log getiri standart sapması). */
export const CRYPTO_HISTORY_VOL = 0.035;

export function withCrypto(s: Scenario): Scenario {
  if (s.assets.some((a) => a.costProfile === "kripto")) return s;
  const used = new Set(s.assets.map((a) => a.slot));
  const slot = "ABCDEFGHIJ".split("").find((c) => !used.has(c))!;
  const n = s.assets[0].close.length;
  const t0 = s.historyDays - 1;
  const rnd = mulberry32(cyrb53(`kripto:${s.id}`));
  const z = () => Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-12))) * Math.cos(2 * Math.PI * rnd());
  // Hafif yükselen, oynak bir rastgele yürüyüş; ilk karar gününde 100'e normalize
  const walk = [1];
  for (let i = 1; i < n; i++) walk.push(walk[i - 1] * Math.exp(0.001 + CRYPTO_HISTORY_VOL * z()));
  const close = walk.map((v) => (v / walk[t0]) * 100);
  return {
    ...s,
    assets: [
      ...s.assets,
      { slot, assetClass: "kripto", label: "Kripto Para", hint: "Bitcoin veya Ethereum", costProfile: "kripto", currency: "USD", close, filled: [] },
    ],
    reveal: {
      ...s.reveal,
      assets: [...s.reveal.assets, { slot, assetClass: "kripto", name: "Bitcoin (BTC)", symbol: "BTC-USD", source: "Bitcoin (BTC)" }],
    },
  };
}

export function withCryptoFile(file: ScenarioFile): ScenarioFile {
  return { ...file, scenarios: file.scenarios.map(withCrypto) };
}
