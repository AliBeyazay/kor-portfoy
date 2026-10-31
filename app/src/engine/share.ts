import { trSignedPct } from "./format";
import type { ScoreResult } from "./score";
import type { RoundRecord } from "./types";

/** Tur karesi: turda benchmark'tan eşikten fazla iyi 🟩, eşik içinde 🟨, kötü 🟥. */
export function roundSquare(r: RoundRecord, threshold: number): string {
  const diff = (r.valueEnd / r.valueStart - 1) - (r.benchEnd / r.benchStart - 1);
  if (diff > threshold) return "🟩";
  if (diff < -threshold) return "🟥";
  return "🟨";
}

export interface ShareInput {
  gameNumber: number;
  result: ScoreResult;
  rounds: RoundRecord[];
  threshold: number;
}

export function shareText(i: ShareInput): string {
  const lines = [
    `Başkan Dedi Ki ${i.gameNumber > 0 ? `#${i.gameNumber}` : "Serbest Oyun"} — Skor ${i.result.score} (benchmark 100)`,
    `Getiri ${trSignedPct(i.result.player.totalReturn)} · Benchmark ${trSignedPct(i.result.bench.totalReturn)} · Maks. düşüş ${trSignedPct(-i.result.player.mdd)}`,
    `Turlar: ${i.rounds.map((r) => roundSquare(r, i.threshold)).join("")}`,
  ];
  return lines.join("\n");
}
