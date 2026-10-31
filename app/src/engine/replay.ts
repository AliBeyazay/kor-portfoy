/**
 * Kararlardan oyun durumunu yeniden üretme. Multiplayer'da her oyuncunun değeri ve
 * skoru, oda üzerinden gelen hedef ağırlıklardan bu fonksiyonlarla hesaplanır.
 */
import { newGame, playRound } from "./game";
import type { GameConfig, GameState, Scenario, Targets } from "./types";

/** Başkan açıklamaları tohumu: harf ve rakam, 4–24 karakter. */
export function isValidSeed(seed: string): boolean {
  return /^[A-Za-z0-9]{4,24}$/.test(seed);
}

/** Kararları baştan oynatarak oyun durumunu üretir. */
export function replayGame(s: Scenario, cfg: GameConfig, targets: Targets[], bench?: number[]): GameState {
  return targets.reduce((st, t) => playRound(st, s, cfg, t, bench), newGame(s, cfg));
}

export interface RoundCompare {
  round: number;
  mine: number;
  theirs: number;
  winner: "ben" | "rakip" | "berabere";
}

/** Tur tur karşılaştırma: tur getirisi (işlem maliyetleri dahil) yüksek olan turu alır. */
export function compareRounds(me: GameState, rival: GameState, tieBand = 0.0005): RoundCompare[] {
  return me.rounds.map((r, i) => {
    const o = rival.rounds[i];
    const mine = r.valueEnd / r.valueStart - 1;
    const theirs = o ? o.valueEnd / o.valueStart - 1 : 0;
    const d = mine - theirs;
    return { round: r.round, mine, theirs, winner: Math.abs(d) <= tieBand ? "berabere" : d > 0 ? "ben" : "rakip" };
  });
}
