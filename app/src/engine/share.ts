import { trSignedPct } from "./format";
import { t } from "../i18n";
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
  result: ScoreResult;
  rounds: RoundRecord[];
  threshold: number;
}

export function shareText(i: ShareInput): string {
  const lines = [
    t("Başkan Dedi Ki — Skor {score} (benchmark 100)", { score: i.result.score }),
    t("Getiri {ret} · Benchmark {bench} · Maks. düşüş {mdd}", {
      ret: trSignedPct(i.result.player.totalReturn),
      bench: trSignedPct(i.result.bench.totalReturn),
      mdd: trSignedPct(-i.result.player.mdd),
    }),
    t("Turlar: {squares}", { squares: i.rounds.map((r) => roundSquare(r, i.threshold)).join("") }),
  ];
  return lines.join("\n");
}
