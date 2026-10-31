import { describe, expect, it } from "vitest";
import { compareRounds, decodeDuel, duelFits, encodeDuel, replayGame, sanitizeName } from "../duel";
import { benchmarkValues } from "../game";
import { computeScore } from "../score";
import type { Targets } from "../types";
import { CFG, makeScenario } from "./fixtures";

const s = makeScenario();
const plan: Targets[] = [[40, 10, 0, 30], [null, 50, 20, null], [null, null, null, null], [25, 25, 25, 25], [100, 0, 0, 0], [0, 0, 0, 0]];

describe("düello kodu", () => {
  it("kodla-çöz gidiş dönüşü kayıpsız", () => {
    const c = { date: "2026-11-06", scenarioId: "S-0042", name: "Ayşe Ğ.", targets: plan };
    const code = encodeDuel(c);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeDuel(code)).toEqual({ ...c, name: "Ayşe Ğ" });
  });

  it("serbest oyun tohumunu taşır; eski (v1) linkleri de okur", () => {
    const c = { date: "2026-11-06", scenarioId: "S-0007", name: "a", targets: plan, seed: "Ab12Cd34" };
    expect(decodeDuel(encodeDuel(c))).toEqual(c);
    const v1 = btoa("1|2026-11-06|S-0007|a|x.x.x.x").replace(/=+$/, "");
    expect(decodeDuel(v1)).toEqual({ date: "2026-11-06", scenarioId: "S-0007", name: "a", targets: [[null, null, null, null]] });
    expect(decodeDuel(encodeDuel({ ...c, seed: "kötü tohum!" }))).toBeNull();
  });

  it("bozuk veya kötü niyetli girdiyi reddeder", () => {
    expect(decodeDuel("")).toBeNull();
    expect(decodeDuel("<script>alert(1)</script>")).toBeNull();
    expect(decodeDuel("aGVsbG8gd29ybGQ")).toBeNull();
    const bad = encodeDuel({ date: "2026-11-06", scenarioId: "S-0042", name: "x", targets: [[1, 2, 3, 4]] }).slice(0, -3) + "!!!";
    expect(decodeDuel(bad)).toBeNull();
  });

  it("ismi temizler ve kısaltır", () => {
    expect(sanitizeName("  <b>Mehmet|~</b> ")).toBe("bMehmetb");
    expect(sanitizeName("ÇokUzunBirOyuncuAdıBurada")).toHaveLength(16);
  });

  it("senaryoya uymayan kararları reddeder", () => {
    const ok = { date: "2026-11-06", scenarioId: s.id, name: "a", targets: plan };
    expect(duelFits(ok, s)).toBe(true);
    expect(duelFits({ ...ok, targets: plan.slice(0, 5) }, s)).toBe(false);
    expect(duelFits({ ...ok, targets: [...plan.slice(0, 5), [90, 90, 0, 0]] }, s)).toBe(false);
    expect(duelFits({ ...ok, scenarioId: "S-9999" }, s)).toBe(false);
  });
});

describe("yeniden oynatma", () => {
  it("koddan çözülen kararlar aynı skoru üretir", () => {
    const bench = benchmarkValues(s, CFG);
    const original = replayGame(s, CFG, plan, bench);
    const decoded = decodeDuel(encodeDuel({ date: "2026-11-06", scenarioId: s.id, name: "a", targets: plan }))!;
    const again = replayGame(s, CFG, decoded.targets, bench);
    expect(again.values).toEqual(original.values);
    expect(computeScore(again.values, bench, s.cashGrowth, CFG.score).score).toBe(
      computeScore(original.values, bench, s.cashGrowth, CFG.score).score,
    );
  });

  it("tur tur karşılaştırma", () => {
    const me = replayGame(s, CFG, plan);
    const same = compareRounds(me, me);
    expect(same.every((r) => r.winner === "berabere")).toBe(true);
    const cash = replayGame(s, CFG, Array(6).fill([0, 0, 0, 0]));
    const rounds = compareRounds(me, cash);
    expect(rounds).toHaveLength(6);
    rounds.forEach((r) => expect(["ben", "rakip", "berabere"]).toContain(r.winner));
  });
});
