/**
 * localStorage sarmalayıcı. Her erişim try/catch içinde: gizli pencere, kapalı site
 * verisi veya kota hatasında oyun hafızasız çalışmaya devam eder.
 */
import type { GameState } from "../engine";

// v3: senaryo başına 5–6 varlığa geçildi; önceki sürümlerin kayıtları uyumsuz.
const PREFIX = "kp:v3:";

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* yok say */
  }
}

export type Phase = "title" | "card" | "allocate" | "playback" | "roundEnd" | "news" | "result";

export interface Progress {
  scenarioId: string;
  phase: Phase;
  state: GameState;
  done: boolean;
}

export interface HistoryEntry {
  number: number;
  scenarioId: string;
  score: number;
  playerReturn: number;
  benchReturn: number;
}

export type History = Record<string, HistoryEntry>;

export const storage = {
  loadProgress: (date: string) => read<Progress>(`progress:${date}`),
  saveProgress: (date: string, p: Progress) => write(`progress:${date}`, p),
  clearProgress: (date: string) => remove(`progress:${date}`),
  loadHistory: () => read<History>("history") ?? {},
  loadName: () => read<string>("name") ?? "",
  saveName: (name: string) => write("name", name),
  saveResult(date: string, entry: HistoryEntry): History {
    const h = read<History>("history") ?? {};
    h[date] = entry;
    write("history", h);
    return h;
  },
};

/** Bugünden geriye kesintisiz oynanan gün sayısı. */
export function streak(history: History, today: string): number {
  let n = 0;
  let d = new Date(`${today}T00:00:00Z`);
  while (history[d.toISOString().slice(0, 10)]) {
    n++;
    d = new Date(d.getTime() - 86_400_000);
  }
  return n;
}
