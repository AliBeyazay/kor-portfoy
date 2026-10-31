/**
 * Multiplayer mesaj protokolü. Odayı kuran tarayıcı "sunucu" rolündedir (rooms.ts);
 * diğer oyuncular ona PeerJS veri kanalıyla bağlanır. Oda yalnızca kararları (hedef
 * ağırlıkları) iletir; değer ve skorları her oyuncu aynı motorla kendisi hesaplar.
 */

export type MpTargets = (number | null)[];

export const MAX_PLAYERS = 8;
export const ROUND_SECONDS_OPTIONS = [60, 90, 120, 180] as const;

export type ClientMsg =
  | { t: "create"; name: string; playerId?: string; code?: string }
  | { t: "join"; code: string; name: string; playerId?: string }
  | { t: "start"; scenarioId: string; seed: string; assetCount: number; rounds: number; roundSeconds: number }
  | { t: "submit"; round: number; targets: MpTargets }
  | { t: "leave" };

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
}

export interface GameView {
  scenarioId: string;
  seed: string;
  assetCount: number;
  rounds: number;
  roundSeconds: number;
  /** Karar verilmekte olan tur (0'dan başlar); rounds'a eşitse oyun bitti. */
  round: number;
  /** Bu turun bitiş zamanı (epoch ms). */
  deadline: number;
  /** Bu turda kararını gönderenler (kararların kendisi tur bitene kadar gizli). */
  submitted: string[];
  /** Tamamlanmış turların kararları, oyuncu başına. */
  history: Record<string, MpTargets[]>;
}

export interface RoomView {
  code: string;
  hostId: string;
  phase: "lobby" | "playing" | "finished";
  players: PlayerView[];
  game: GameView | null;
  serverTime: number;
}

export type ServerMsg =
  | { t: "welcome"; playerId: string; code: string }
  | { t: "state"; room: RoomView }
  | { t: "error"; message: string }
  | { t: "left" }
  /** Oda sahibi odayı kapattı. */
  | { t: "closed" }
  /** Kalp atışı: oda sahibi hâlâ burada. */
  | { t: "ping" };

export function sanitizePlayerName(name: unknown): string {
  if (typeof name !== "string") return "";
  return name.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 16);
}

export function isValidTargets(t: unknown, assetCount: number): t is MpTargets {
  if (!Array.isArray(t) || t.length !== assetCount) return false;
  let sum = 0;
  for (const w of t) {
    if (w === null) continue;
    if (typeof w !== "number" || !Number.isFinite(w) || w < 0 || w > 100) return false;
    sum += w;
  }
  return sum <= 100 + 1e-9;
}
