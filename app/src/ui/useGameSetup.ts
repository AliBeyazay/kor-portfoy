import { useMemo } from "react";
import { applyShocks, benchmarkValues, generateShocks, marketComments, newsShocks, worldNews, type GameConfig, type Scenario } from "../engine";
import { setCommentLabels } from "./content";

/** Senaryo + tohumdan oyunun şoklu fiyatlarını, açıklamalarını, yorumlarını, haberlerini ve benchmark'ını üretir. */
export function useGameSetup(realScenario: Scenario, seed: string, cfg: GameConfig) {
  const shocks = useMemo(() => generateShocks(realScenario, seed), [realScenario, seed]);
  const news = useMemo(() => worldNews(realScenario, shocks, seed), [realScenario, shocks, seed]);
  // Ana etki Başkan'dan; dünya haberleri aynı tura daha küçük etkiler ekler
  const scenario = useMemo(() => applyShocks(realScenario, [...shocks, ...newsShocks(shocks, news)]), [realScenario, shocks, news]);
  // Açıklama başına tek yorum: en çok etkilenen varlık hakkındaki beklenti
  const comments = useMemo(() => shocks.map((sh) => marketComments(scenario, sh, seed).slice(0, 1)), [scenario, shocks, seed]);
  const bench = useMemo(() => benchmarkValues(scenario, cfg), [scenario, cfg]);
  // Şablonlu yorumlar çevrilirken bu senaryonun varlık adları kullanılır
  setCommentLabels(realScenario.assets.map((a) => a.label));
  /** r. turdan sonra yapılan açıklama (r+1. turu etkiler). */
  const shockAfter = (r: number) => shocks.find((sh) => sh.afterRound === r);
  return { shocks, scenario, comments, news, bench, shockAfter };
}
