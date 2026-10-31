import { cyrb53 } from "./rng";
import type { ScenarioFile } from "./types";

const DAY_MS = 86_400_000;

/** Verilen anın Europe/Istanbul takvimindeki tarihi (YYYY-MM-DD). */
export function istanbulDate(now: Date): string {
  // en-CA biçimi YYYY-MM-DD verir
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(now);
}

/** İki ISO tarihi arasındaki gün farkı (UTC gece yarısına göre, saat dilimi etkisiz). */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

export interface DailyPick {
  /** Oyun numarası (#1 = çıkış günü). */
  number: number;
  date: string;
  scenarioId: string;
}

/**
 * Tarih → senaryo. Havuz N senaryoysa her N günlük döngüde her senaryo tam bir kez
 * gelir. Döngü içindeki sıra pipeline'ın ürettiği `order` listesidir (tanınır dönemler
 * seyrek yerleştirilmiş); her döngünün başlangıç noktası döngü numarasından türetilen
 * seed ile kaydırılır.
 */
export function pickDaily(file: Pick<ScenarioFile, "order">, dateIso: string, launchDate: string): DailyPick {
  const n = file.order.length;
  if (n === 0) throw new Error("Senaryo havuzu boş");
  const d = daysBetween(launchDate, dateIso);
  const cycle = Math.floor(d / n);
  const offset = cycle === 0 ? 0 : cyrb53(`kor-portfoy:${cycle}`) % n;
  const idx = (((d % n) + n) % n + offset) % n;
  return { number: d + 1, date: dateIso, scenarioId: file.order[idx] };
}
