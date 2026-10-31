/**
 * Linkle düello: sunucusuz çok oyunculu mod.
 *
 * Link yalnızca oyunun kimliğini (tarih, senaryo) ve oyuncunun her turdaki hedef
 * ağırlıklarını taşır. Rakibin değer serisi ve skoru alıcı tarafında motorla yeniden
 * oynatılarak hesaplanır; linke elle skor yazılamaz.
 */
import { newGame, playRound } from "./game";
import { validateTargets } from "./portfolio";
import type { GameConfig, GameState, Scenario, Targets } from "./types";

export interface DuelChallenge {
  date: string;
  scenarioId: string;
  name: string;
  targets: Targets[];
  /** Serbest oyunlarda başkan açıklamalarının tohumu; günlük oyunda yok (gün numarasından türetilir). */
  seed?: string;
}

const VERSION = "2";

export function sanitizeName(name: string): string {
  return name.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 16);
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeDuel(c: DuelChallenge): string {
  const rounds = c.targets.map((t) => t.map((w) => (w === null ? "x" : String(Number(w.toFixed(2))))).join(".")).join("~");
  return toBase64Url([VERSION, c.date, c.scenarioId, sanitizeName(c.name), rounds, c.seed ?? ""].join("|"));
}

export function isValidSeed(seed: string): boolean {
  return /^[A-Za-z0-9]{4,24}$/.test(seed);
}

/** Güvenilmeyen girdi: her alan doğrulanır, hatada null döner. */
export function decodeDuel(code: string): DuelChallenge | null {
  try {
    if (!/^[A-Za-z0-9_-]{8,2000}$/.test(code)) return null;
    const parts = fromBase64Url(code).split("|");
    // v1: tohumsuz (yalnızca günlük oyun), v2: sonda isteğe bağlı tohum
    const ok = (parts[0] === "1" && parts.length === 5) || (parts[0] === VERSION && parts.length === 6);
    if (!ok) return null;
    const [, date, scenarioId, name, rounds, seed = ""] = parts;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[A-Z]+-\d{1,6}$/.test(scenarioId)) return null;
    if (seed && !isValidSeed(seed)) return null;
    const targets: Targets[] = rounds.split("~").map((r) =>
      r.split(".").map((w) => {
        if (w === "x") return null;
        const v = Number(w);
        if (!Number.isFinite(v)) throw new Error("geçersiz ağırlık");
        return v;
      }),
    );
    return { date, scenarioId, name: sanitizeName(name) || "Rakip", targets, ...(seed ? { seed } : {}) };
  } catch {
    return null;
  }
}

/** Düello kararlarının bu senaryoya uyduğunu doğrular. */
export function duelFits(c: DuelChallenge, s: Scenario): boolean {
  if (c.scenarioId !== s.id || c.targets.length !== s.rounds) return false;
  try {
    c.targets.forEach((t) => validateTargets(t, s.assets.length));
    return true;
  } catch {
    return false;
  }
}

/** Kararları baştan oynatarak rakibin oyun durumunu üretir. */
export function replayGame(s: Scenario, cfg: GameConfig, targets: Targets[], bench?: number[]): GameState {
  return targets.reduce((st, t) => playRound(st, s, cfg, t, bench), newGame(s, cfg));
}

export interface DuelRound {
  round: number;
  mine: number;
  theirs: number;
  winner: "ben" | "rakip" | "berabere";
}

/** Tur tur karşılaştırma: tur getirisi (işlem maliyetleri dahil) yüksek olan turu alır. */
export function compareRounds(me: GameState, rival: GameState, tieBand = 0.0005): DuelRound[] {
  return me.rounds.map((r, i) => {
    const o = rival.rounds[i];
    const mine = r.valueEnd / r.valueStart - 1;
    const theirs = o ? o.valueEnd / o.valueStart - 1 : 0;
    const d = mine - theirs;
    return { round: r.round, mine, theirs, winner: Math.abs(d) <= tieBand ? "berabere" : d > 0 ? "ben" : "rakip" };
  });
}
