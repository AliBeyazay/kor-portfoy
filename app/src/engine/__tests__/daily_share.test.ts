import { describe, expect, it } from "vitest";
import { daysBetween, istanbulDate, pickDaily } from "../daily";
import { trNumber, trSignedPct } from "../format";
import { roundSquare, shareText } from "../share";
import type { RoundRecord } from "../types";

const order = Array.from({ length: 80 }, (_, i) => `S-${String(i + 1).padStart(4, "0")}`);

describe("günlük seçim", () => {
  it("İstanbul saatine göre tarih döndürür", () => {
    expect(istanbulDate(new Date("2026-10-31T20:59:00Z"))).toBe("2026-10-31");
    expect(istanbulDate(new Date("2026-10-31T21:00:00Z"))).toBe("2026-11-01");
  });

  it("aynı tarih her zaman aynı senaryoyu verir; çıkış günü #1", () => {
    const a = pickDaily({ order }, "2027-03-15", "2026-11-01");
    const b = pickDaily({ order }, "2027-03-15", "2026-11-01");
    expect(a).toEqual(b);
    expect(pickDaily({ order }, "2026-11-01", "2026-11-01")).toMatchObject({ number: 1, scenarioId: "S-0001" });
  });

  it("her N günlük döngüde her senaryo tam bir kez gelir", () => {
    for (const cycle of [0, 1, 5]) {
      const seen = new Set<string>();
      for (let d = 0; d < 80; d++) {
        const date = new Date(Date.parse("2026-11-01T00:00:00Z") + (cycle * 80 + d) * 86_400_000).toISOString().slice(0, 10);
        seen.add(pickDaily({ order }, date, "2026-11-01").scenarioId);
      }
      expect(seen.size).toBe(80);
    }
  });

  it("gün farkı yaz saatinden etkilenmez", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });
});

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
      gameNumber: 12,
      result: {
        score: 132, rawScore: 131.6, cashReturn: 0.03,
        player: { sharpe: 1, mdd: 0.042, q: 0.8, totalReturn: 0.084 },
        bench: { sharpe: 0.5, mdd: 0.06, q: 0.2, totalReturn: 0.031 },
      },
      rounds: [rec(100, 103, 100, 101), rec(100, 99, 100, 101)],
      threshold: 0.005,
    });
    expect(text).toBe(
      "Başkan Dedi Ki #12 — Skor 132 (benchmark 100)\n" +
        "Getiri +%8,4 · Benchmark +%3,1 · Maks. düşüş −%4,2\n" +
        "Turlar: 🟩🟥",
    );
  });
});
