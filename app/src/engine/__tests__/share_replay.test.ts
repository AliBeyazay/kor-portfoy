import { describe, expect, it } from "vitest";
import { trNumber, trSignedPct } from "../format";
import { benchmarkValues, newGame, playRound } from "../game";
import { compareRounds, isValidSeed, replayGame } from "../replay";
import { roundSquare, shareText } from "../share";
import type { RoundRecord, Targets } from "../types";
import { CFG, makeScenario } from "./fixtures";

describe("biçimler ve paylaşım", () => {
  it("Türkçe sayı biçimi", () => {
    expect(trNumber(1234567.891, 2)).toBe("1.234.567,89");
    expect(trSignedPct(0.0844)).toBe("+%8,4");
    expect(trSignedPct(-0.042)).toBe("−%4,2");
    expect(trSignedPct(0.00001)).toBe("%0,0");
  });

  const rec = (v0: number, v1: number, b0: number, b1: number): RoundRecord => ({
    round: 1, targets: [], trades: [], cost: 0, valueStart: v0, valueEnd: v1, benchStart: b0, benchEnd: b1,
  });

  it("tur kareleri", () => {
    expect(roundSquare(rec(100, 103, 100, 101), 0.005)).toBe("🟩");
    expect(roundSquare(rec(100, 101.2, 100, 101), 0.005)).toBe("🟨");
    expect(roundSquare(rec(100, 99, 100, 101), 0.005)).toBe("🟥");
  });

  it("paylaşım metni", () => {
    const text = shareText({
      result: {
        score: 132, rawScore: 131.6, cashReturn: 0.03,
        player: { sharpe: 1, mdd: 0.042, q: 0.8, totalReturn: 0.084 },
        bench: { sharpe: 0.5, mdd: 0.06, q: 0.2, totalReturn: 0.031 },
      },
      rounds: [rec(100, 103, 100, 101), rec(100, 99, 100, 101)],
      threshold: 0.005,
    });
    expect(text).toBe(
      "Başkan Dedi Ki — Skor 132 (benchmark 100)\n" +
        "Getiri +%8,4 · Benchmark +%3,1 · Maks. düşüş −%4,2\n" +
        "Turlar: 🟩🟥",
    );
  });
});

describe("yeniden oynatma", () => {
  const s = makeScenario();
  const plan: Targets[] = [[40, 10, 0, 30], [null, 50, 20, null], [null, null, null, null], [25, 25, 25, 25], [100, 0, 0, 0], [0, 0, 0, 0]];

  it("kararlardan aynı durumu üretir", () => {
    const bench = benchmarkValues(s, CFG);
    const direct = plan.reduce((st, t) => playRound(st, s, CFG, t, bench), newGame(s, CFG));
    expect(replayGame(s, CFG, plan, bench)).toEqual(direct);
    expect(replayGame(s, CFG, plan.slice(0, 2), bench).round).toBe(2);
  });

  it("tur tur karşılaştırma", () => {
    const me = replayGame(s, CFG, plan);
    expect(compareRounds(me, me).every((r) => r.winner === "berabere")).toBe(true);
    const cash = replayGame(s, CFG, Array(6).fill([0, 0, 0, 0]));
    expect(compareRounds(me, cash)).toHaveLength(6);
  });

  it("tohum doğrulama", () => {
    expect(isValidSeed("Ab12Cd34")).toBe(true);
    expect(isValidSeed("kötü tohum")).toBe(false);
    expect(isValidSeed("ab")).toBe(false);
  });
});
