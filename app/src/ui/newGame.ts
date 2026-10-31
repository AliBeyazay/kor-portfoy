import { generateShocks, pickFreshGame, rememberGame, type Scenario, type ScenarioFile } from "../engine";
import { storage } from "../storage/local";

export function randomSeed(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function cryptoRand(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 4294967296;
}

/** Bu tarayıcıda son oynananlarla en az çakışan yeni senaryo + tohum. */
export function freshGame(file: ScenarioFile) {
  return pickFreshGame(file.scenarios, storage.loadRecent(), cryptoRand, randomSeed);
}

/** Oynanmaya başlanan oyunu bu tarayıcının geçmişine yazar. */
export function rememberPlayed(scenario: Scenario, seed: string) {
  const ids = generateShocks(scenario, seed).map((s) => s.eventId);
  storage.saveRecent(rememberGame(storage.loadRecent(), scenario.id, ids));
}
