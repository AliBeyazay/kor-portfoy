/**
 * Oyunun kendi piyasası: oyun günlerindeki fiyatlar gerçek veriden değil, Başkan'ın
 * açıklamalarından ve dünya haberlerinden üretilir. Amaç oyun içi tutarlılık:
 *
 * - Açıklama bir varlığa "yükselir" diyorsa o varlık sonraki turda yükselir, "düşer"
 *   diyorsa düşer. Ters tepki yok.
 * - Etkinin büyüklüğü açıklamadaki etkiyle orantılıdır (küçük ±%20 oynamayla).
 * - Açıklamada adı geçmeyen varlık ortalamada nakit faizinin biraz üstünde kazanır (risk
 *   primi); üstüne küçük, türüne göre gürültü (kripto oynak, tahvil sakin). Gürültü hiçbir
 *   zaman açıklamanın yönünü çeviremez.
 * - Etkinin çoğu açıklamadan hemen sonraki günlerde fiyatlanır (DAY_WEIGHTS) ve kalıcıdır.
 *
 * Geçmiş (ilk karar gününe kadar) gerçek veri olarak kalır. Her şey tohumdan deterministiktir:
 * aynı oyunu oynayan herkes aynı fiyatları görür.
 */
import { cyrb53, mulberry32 } from "./rng";
import type { Scenario } from "./types";
import type { EffectKey, Shock } from "./events";

/** Şokun tur günlerine dağılımı: etkinin çoğu ilk günlerde fiyatlanır. */
export const DAY_WEIGHTS = [0.4, 0.25, 0.15, 0.1, 0.1];
/** Tur sonunda TL fiyatı planlanan etkinin en az bu kadarı, planlanan yönde hareket etmiş olur. */
export const MIN_SHARE = 0.6;
/** Bundan küçük planlanan etkiler yok sayılır (varlık yalnızca faiz + gürültüyle gider). */
export const MIN_EFFECT = 0.002;
/** Gürültünün tur toplamından kalan pay: günler içinde oynar, tur sonucunu az etkiler. */
export const NOISE_KEEP = 0.3;
/**
 * Riskli varlıkların nakde göre günlük fazladan getirisi (risk primi, log). 80 günlük oyunda
 * yaklaşık +%4: hiçbir şey yapmadan nakitte beklemek ortalamada piyasanın gerisinde kalır.
 */
export const RISK_PREMIUM = 0.0005;

/** Varlık türüne göre günlük gürültü (log getiri standart sapması). */
export const DAILY_VOL: Record<EffectKey, number> = {
  kripto: 0.018,
  petrol: 0.01,
  bist_hisse: 0.009,
  abd_hisse_etf: 0.007,
  emtia: 0.006,
  altin: 0.005,
  doviz: 0.003,
  tahvil_etf: 0.002,
};

/** Box–Muller ile tohumlu standart normal. */
function normal(rnd: () => number): () => number {
  return () => {
    const u = Math.max(rnd(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
  };
}

/**
 * Açıklama ve haber şoklarından oyun günlerinin fiyatlarını üretir; yeni senaryo döndürür
 * (girdi değişmez). Hesap oyuncunun gördüğü TL fiyatı üzerinden yapılır; USD varlıklarda
 * yerel fiyat, kur hareketi çıkarılarak bulunur.
 */
export function simulateMarket(s: Scenario, shocks: Shock[], seed: string): Scenario {
  const t0 = s.historyDays - 1;
  const D = s.roundDays;
  const fx = s.fx.USDTRY;
  if (DAY_WEIGHTS.length !== D) throw new Error("DAY_WEIGHTS tur gün sayısıyla uyuşmuyor");

  // Tur başına (1..rounds) varlık başına toplam planlanan log etki: r. turdan sonraki açıklama r+1. turu etkiler
  const plan = Array.from({ length: s.rounds + 1 }, () => s.assets.map(() => 0));
  for (const sh of shocks) {
    const round = sh.afterRound + 1;
    if (round > s.rounds) continue;
    sh.realized.forEach((R, i) => {
      if (R !== 0) plan[round][i] += Math.log(1 + R);
    });
  }

  return {
    ...s,
    assets: s.assets.map((a, i) => {
      const z = normal(mulberry32(cyrb53(`piyasa:${seed}:${s.id}:${a.slot}`)));
      const vol = DAILY_VOL[a.costProfile as EffectKey] ?? 0.006;
      const fxRet = (idx: number) => (a.currency === "USD" ? Math.log(fx[idx] / fx[idx - 1]) : 0);
      const close = a.close.slice(0, t0 + 1);
      for (let r = 1; r <= s.rounds; r++) {
        const E = plan[r][i];
        const drift = Array.from({ length: D }, (_, d) => Math.log(s.cashGrowth[(r - 1) * D + d]) + RISK_PREMIUM);
        const driftSum = drift.reduce((x, y) => x + y, 0);
        // Günlük gürültü; tur toplamının çoğu geri alınır
        const noise = Array.from({ length: D }, () => vol * z());
        const sum = noise.reduce((x, y) => x + y, 0);
        let keep = NOISE_KEEP * sum;
        // Oyuncunun gördüğü TL fiyatı tur sonunda açıklamanın yönünde ve en az MIN_SHARE·|E| kadar
        // hareket etmiş olmalı: faiz, risk primi ve gürültü küçük bir "düşer"i yükselişe çeviremez
        if (Math.abs(E) >= MIN_EFFECT && Math.sign(E) * (driftSum + E + keep) < MIN_SHARE * Math.abs(E)) {
          keep = Math.sign(E) * MIN_SHARE * Math.abs(E) - driftSum - E;
        }
        const shift = (keep - sum) / D;
        for (let d = 0; d < D; d++) {
          const idx = t0 + (r - 1) * D + d + 1;
          const tl = drift[d] + DAY_WEIGHTS[d] * E + noise[d] + shift;
          close.push(close[idx - 1] * Math.exp(tl - fxRet(idx)));
        }
      }
      return { ...a, close };
    }),
  };
}
