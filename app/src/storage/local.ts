/**
 * localStorage sarmalayıcı. Her erişim try/catch içinde: gizli pencere, kapalı site
 * verisi veya kota hatasında oyun hafızasız çalışmaya devam eder.
 */
import type { GameState, Recent } from "../engine";

// v6: oyunlar 16 tur; önceki 8 turluk senaryo kayıtları uyumsuz.
const PREFIX = "kp:v6:";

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

/** Eski sürümlerin kayıtlarını (kp:v5: gibi) bir kez temizler; artık okunmuyorlar, yer kaplamasınlar. */
function dropOldVersions(): void {
  try {
    const ls = window.localStorage;
    const old = Object.keys(ls).filter((k) => /^kp:v\d+:/.test(k) && !k.startsWith(PREFIX));
    old.forEach((k) => ls.removeItem(k));
  } catch {
    /* yok say */
  }
}
if (typeof window !== "undefined") dropOldVersions();

export type Phase = "intro" | "card" | "allocate" | "playback" | "roundEnd" | "news" | "result";

export interface Progress {
  scenarioId: string;
  phase: Phase;
  state: GameState;
  done: boolean;
}

export interface HistoryEntry {
  scenarioId: string;
  score: number;
  playerReturn: number;
  benchReturn: number;
  finishedAt: number;
}

export type History = Record<string, HistoryEntry>;

export const storage = {
  // "progress2": oyun içi fiyatlar artık simülasyondan; eski fiyatlarla kaydedilmiş yarım oyunlar devam ettirilmez
  // (geçmiş skorlar ve ayarlar korunur)
  loadProgress: (game: string) => read<Progress>(`progress2:${game}`),
  saveProgress: (game: string, p: Progress) => write(`progress2:${game}`, p),
  clearProgress: (game: string) => remove(`progress2:${game}`),
  /** Yarım kalan normal oyunun anahtarı ("S-0042.tohum"). */
  loadCurrent: () => read<string>("current"),
  saveCurrent: (game: string | null) => (game ? write("current", game) : remove("current")),
  loadHistory: () => read<History>("history") ?? {},
  saveResult(game: string, entry: HistoryEntry): History {
    const h = read<History>("history") ?? {};
    h[game] = entry;
    write("history", h);
    return h;
  },
  /** Son oynanan senaryolar ve görülen açıklamalar (tekrarı azaltmak için). */
  loadRecent: (): Recent => read<Recent>("recent") ?? { scenarios: [], events: [] },
  saveRecent: (r: Recent) => write("recent", r),
  loadName: () => read<string>("name") ?? "",
  saveName: (name: string) => write("name", name),
};

export function historyStats(h: History) {
  const scores = Object.values(h).map((e) => e.score);
  return {
    played: scores.length,
    avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
    best: scores.length ? Math.max(...scores) : 0,
  };
}
