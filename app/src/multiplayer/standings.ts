/**
 * Odadaki herkesin durumunu, oda üzerinden gelen kararlardan hesaplar (saf fonksiyon).
 */
import { computeScore, replayGame, type GameConfig, type GameState, type Scenario } from "../engine";
import type { GameView, PlayerView } from "./protocol";

export interface Standing {
  id: string;
  name: string;
  connected: boolean;
  state: GameState;
  value: number;
  ret: number;
  /** Oyun bittiğinde risk ayarlı skor. */
  score: number | null;
  submitted: boolean;
}

export function standings(
  scenario: Scenario,
  cfg: GameConfig,
  bench: number[],
  game: GameView,
  players: PlayerView[],
  rounds: number = game.round,
): Standing[] {
  const list = players
    .filter((p) => game.history[p.id])
    .map((p) => {
      const state = replayGame(scenario, cfg, game.history[p.id].slice(0, rounds), bench);
      const value = state.values[state.values.length - 1];
      return {
        id: p.id,
        name: p.name,
        connected: p.connected,
        state,
        value,
        ret: value / cfg.initialCash - 1,
        score: state.finished ? computeScore(state.values, bench, scenario.cashGrowth, cfg.score).score : null,
        submitted: game.submitted.includes(p.id),
      };
    });
  // Bittiyse skora, sürüyorsa portföy değerine göre sırala
  return list.sort((a, b) => (a.score !== null && b.score !== null ? b.score - a.score : 0) || b.value - a.value);
}
