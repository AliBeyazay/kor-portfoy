import { useMemo } from "react";
import { applyShocks, benchmarkValues, generateShocks, marketComments, type GameConfig, type Scenario } from "../engine";

/** Senaryo + tohumdan oyunun şoklu fiyatlarını, açıklamalarını, yorumlarını ve benchmark'ını üretir. */
export function useGameSetup(realScenario: Scenario, seed: string, cfg: GameConfig) {
  const shocks = useMemo(() => generateShocks(realScenario, seed), [realScenario, seed]);
  const scenario = useMemo(() => applyShocks(realScenario, shocks), [realScenario, shocks]);
  const comments = useMemo(() => shocks.map((sh) => marketComments(scenario, sh, seed)), [scenario, shocks, seed]);
  const bench = useMemo(() => benchmarkValues(scenario, cfg), [scenario, cfg]);
  /** r. turdan sonra yapılan açıklama (r+1. turu etkiler). */
  const shockAfter = (r: number) => shocks.find((sh) => sh.afterRound === r);
  return { shocks, scenario, comments, bench, shockAfter };
}
