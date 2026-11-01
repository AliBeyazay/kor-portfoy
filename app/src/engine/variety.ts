/**
 * Tekrarı azaltan yeni oyun seçimi (saf fonksiyonlar).
 *
 * Oyuncunun son oynadığı senaryolar ve son gördüğü başkan açıklamaları hatırlanır.
 * Yeni oyunda bu senaryolar atlanır; birkaç rastgele tohum denenir ve son görülen
 * açıklamalarla en az çakışan tohum seçilir. Seçilen tohum yine deterministiktir:
 * aynı linki açan herkes aynı oyunu görür.
 */
import { generateShocks } from "./events";
import type { Scenario } from "./types";

export interface Recent {
  scenarios: string[];
  events: string[];
}

// Oyun başına 15 açıklama: son oyunun açıklamaları hatırlanır; ~70'lik havuzda bunlardan kaçınan yeni 15'li bulunur
export const RECENT_LIMITS = { scenarios: 60, events: 15 };

export function pickFreshGame(
  scenarios: Scenario[],
  recent: Recent,
  rand: () => number,
  newSeed: () => string,
  // Açıklama seçimi ucuz; çok sayıda tohum denemek, son 30 açıklamadan hiç görülmemiş 5'li bulmayı neredeyse garantiler
  tries = 300,
): { scenario: Scenario; seed: string } {
  const seen = new Set(recent.scenarios);
  const fresh = scenarios.filter((s) => !seen.has(s.id));
  const pool = fresh.length ? fresh : scenarios;
  const scenario = pool[Math.floor(rand() * pool.length) % pool.length];

  const seenEvents = new Set(recent.events);
  let best = { seed: newSeed(), overlap: Infinity };
  for (let i = 0; i < tries && best.overlap > 0; i++) {
    const seed = i === 0 ? best.seed : newSeed();
    const overlap = generateShocks(scenario, seed).filter((sh) => seenEvents.has(sh.eventId)).length;
    if (overlap < best.overlap) best = { seed, overlap };
  }
  return { scenario, seed: best.seed };
}

/** Oynanan oyunu geçmişe ekler (en yeni başta, sınırlı uzunlukta). */
export function rememberGame(recent: Recent, scenarioId: string, eventIds: string[], limits = RECENT_LIMITS): Recent {
  const scenarios = [scenarioId, ...recent.scenarios.filter((x) => x !== scenarioId)].slice(0, limits.scenarios);
  const events = [...eventIds, ...recent.events.filter((x) => !eventIds.includes(x))].slice(0, limits.events);
  return { scenarios, events };
}
