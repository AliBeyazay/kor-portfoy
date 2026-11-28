import { useMemo } from "react";
import { benchmarkValues, generateShocks, newsShocks, playerComment, simulateMarket, worldNews, type GameConfig, type Scenario } from "../engine";
import { setCommentLabels } from "./content";

/**
 * Senaryo + tohumdan oyunun fiyatlarını, açıklamalarını, yorumlarını, haberlerini ve benchmark'ını üretir.
 * Geçmiş gerçek veridir; oyun günlerinin fiyatları açıklama ve haberlerden üretilir (bkz. engine/market.ts).
 */
export function useGameSetup(realScenario: Scenario, seed: string, cfg: GameConfig) {
  const shocks = useMemo(() => generateShocks(realScenario, seed), [realScenario, seed]);
  const news = useMemo(() => worldNews(realScenario, shocks, seed), [realScenario, shocks, seed]);
  // Ana etki Başkan'dan; dünya haberleri aynı tura daha küçük etkiler ekler
  const scenario = useMemo(() => simulateMarket(realScenario, [...shocks, ...newsShocks(shocks, news)], seed), [realScenario, shocks, news, seed]);
  // Açıklama başına tek yorum; cevabı vermez, oyuncuya yorum payı bırakır (bkz. playerComment)
  const comments = useMemo(() => shocks.map((sh) => [playerComment(scenario, sh, seed)]), [scenario, shocks, seed]);
  const bench = useMemo(() => benchmarkValues(scenario, cfg), [scenario, cfg]);
  // Şablonlu yorumlar çevrilirken bu senaryonun varlık adları kullanılır
  setCommentLabels(realScenario.assets.map((a) => a.label));
  /** r. turdan sonra yapılan açıklama (r+1. turu etkiler). */
  const shockAfter = (r: number) => shocks.find((sh) => sh.afterRound === r);
  return { shocks, scenario, comments, news, bench, shockAfter };
}
