import { describe, expect, it } from "vitest";
import { applyShocks, commentWasRight, DAY_WEIGHTS, EVENTS, FIRMS, generateShocks, marketComments, MIN_SHARE, REAL_DAMPING, type Shock } from "../events";
import { benchmarkValues, newGame, playRound } from "../game";
import { computeScore } from "../score";
import type { Targets } from "../types";
import { CFG, makeScenario } from "./fixtures";

const s = makeScenario();

describe("başkan açıklamaları", () => {
  it("aynı tohum aynı açıklamaları verir; farklı tohum farklı", () => {
    expect(generateShocks(s, "#5")).toEqual(generateShocks(s, "#5"));
    const ids = (seed: string) => generateShocks(s, seed).map((x) => x.eventId).join();
    const variants = new Set(["#1", "#2", "#3", "#4", "#5", "#6"].map(ids));
    expect(variants.size).toBeGreaterThan(1);
  });

  it("son tur hariç her turdan sonra bir açıklama, hepsi farklı olay", () => {
    const sh = generateShocks(s, "x");
    expect(sh.map((x) => x.afterRound)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(sh.map((x) => x.eventId)).size).toBe(5);
    sh.forEach((x) => expect(x.realized).toHaveLength(4));
  });

  it("en az 45 benzersiz açıklama; her biri için yorum üretilir", () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(45);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    const keys = new Set(["bist_hisse", "abd_hisse_etf", "altin", "tahvil_etf", "kripto", "doviz", "petrol", "emtia"]);
    for (const ev of EVENTS) {
      Object.keys(ev.effects).forEach((k) => expect(keys.has(k)).toBe(true));
      const sh: Shock = { afterRound: 1, eventId: ev.id, text: ev.text, realized: s.assets.map(() => 0), reversed: false };
      expect(marketComments(s, sh, "x").length).toBeGreaterThan(0);
    }
  });

  it("petrol açıklamaları petrol varlığını etkiler", () => {
    const oil = makeScenario();
    oil.assets[3].costProfile = "petrol";
    const sh = generateShocks(oil, "petrol-test");
    for (const x of sh) {
      const ev = EVENTS.find((e) => e.id === x.eventId)!;
      if (ev.effects.petrol) expect(x.realized[3]).not.toBe(0);
    }
    const hurmuz: Shock = { afterRound: 1, eventId: "hurmuz", text: "", realized: [0, 0, 0, 0.1], reversed: false };
    expect(marketComments(oil, hurmuz, "x").some((c) => c.asset === 3 && c.dir === 1)).toBe(true);
  });

  it("etkisi olmayan olay sıfır şok üretir", () => {
    const golf = EVENTS.find((e) => e.id === "golf")!;
    expect(Object.keys(golf.effects)).toHaveLength(0);
  });

  it("DAY_WEIGHTS toplamı 1", () => {
    expect(DAY_WEIGHTS.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(DAY_WEIGHTS).toHaveLength(s.roundDays);
  });
});

describe("piyasa yorumları", () => {
  const shocks = generateShocks(s, "yorum-test");

  it("her açıklama için 1–3 yorum, kurgusal kurumlardan, tekrarsız", () => {
    for (const sh of shocks) {
      const cs = marketComments(s, sh, "yorum-test");
      expect(cs.length).toBeGreaterThanOrEqual(1);
      expect(cs.length).toBeLessThanOrEqual(3);
      cs.forEach((c) => expect(FIRMS).toContain(c.firm));
      expect(new Set(cs.map((c) => c.firm)).size).toBe(cs.length);
      cs.forEach((c) => c.asset !== undefined && expect(c.asset).toBeLessThan(s.assets.length));
    }
    expect(marketComments(s, shocks[0], "yorum-test")).toEqual(marketComments(s, shocks[0], "yorum-test"));
  });

  it("ters görüş, piyasa ters tepki verdiğinde haklı çıkar", () => {
    const base = { afterRound: 1, eventId: "iran-savas", text: "", reversed: false };
    const normal: Shock = { ...base, realized: [-0.05, 0.04, 0.03, -0.06] };
    const reversed: Shock = { ...base, realized: [0.02, -0.02, -0.01, 0.03], reversed: true };
    const cs = marketComments(s, normal, "z");
    const contra = cs.find((c) => c.contrarian)!;
    const consensus = cs.find((c) => !c.contrarian && c.dir !== undefined)!;
    expect(commentWasRight(consensus, normal)).toBe(true);
    expect(commentWasRight(contra, normal)).toBe(false);
    expect(commentWasRight(consensus, reversed)).toBe(false);
    expect(commentWasRight(contra, reversed)).toBe(true);
  });

  it("etkisiz olayda yönsüz yorum verir", () => {
    const golf: Shock = { afterRound: 1, eventId: "golf", text: "", realized: [0, 0, 0, 0], reversed: false };
    const cs = marketComments(s, golf, "g");
    expect(cs.length).toBeGreaterThan(0);
    cs.forEach((c) => expect(commentWasRight(c, golf)).toBeNull());
  });
});

describe("applyShocks: oyun içi tutarlılık", () => {
  // Varlık 0 TL, varlık 1 USD (kur hareketi dahil); gerçek veri iki yönde de gidebilir
  const shock: Shock = { afterRound: 2, eventId: "t", text: "t", realized: [-0.1, 0.2, 0, 0], reversed: false };
  const out = applyShocks(s, [shock]);
  const announced = s.historyDays - 1 + 2 * s.roundDays;
  const tl = (sc: typeof s, i: number, idx: number) => sc.assets[i].close[idx] * (sc.assets[i].currency === "USD" ? sc.fx.USDTRY[idx] : 1);

  it("açıklama gününe kadar fiyatlar değişmez (ileriye bakma yok)", () => {
    for (let i = 0; i <= announced; i++) {
      expect(out.assets[0].close[i]).toBe(s.assets[0].close[i]);
      expect(out.assets[1].close[i]).toBe(s.assets[1].close[i]);
    }
  });

  it("tur, açıklamanın yönünde ve planın en az %60'ı kadar TL hareketiyle biter", () => {
    [-0.1, 0.2].forEach((R, i) => {
      const E = Math.log(1 + R);
      const got = Math.log(tl(out, i, announced + 5) / tl(out, i, announced));
      expect(Math.sign(got)).toBe(Math.sign(E));
      expect(Math.abs(got)).toBeGreaterThanOrEqual(MIN_SHARE * Math.abs(E) - 1e-12);
      // gerçek hareket kısıldı: plandan en fazla REAL_DAMPING × gerçek tur hareketi kadar sapar
      const real = Math.log(tl(s, i, announced + 5) / tl(s, i, announced));
      expect(Math.abs(got - E)).toBeLessThanOrEqual(REAL_DAMPING * Math.abs(real) + 1e-12);
    });
  });

  it("gerçek veri tersine giderse bile yön korunur", () => {
    // Gerçekte %30 yükselen varlık için "düşecek" açıklaması
    const up = makeScenario({ drift: [0.06, 0, 0, 0], usd: [false, false, false, false] });
    const res = applyShocks(up, [{ afterRound: 2, eventId: "t", text: "t", realized: [-0.05, 0, 0, 0], reversed: false }]);
    const got = Math.log(res.assets[0].close[announced + 5] / res.assets[0].close[announced]);
    expect(got).toBeLessThanOrEqual(MIN_SHARE * Math.log(0.95) + 1e-12);
  });

  it("turdan sonra gerçek günlük hareketler aynen devam eder", () => {
    for (let idx = announced + 6; idx < s.assets[0].close.length; idx++) {
      for (const i of [0, 1]) {
        expect(Math.log(out.assets[i].close[idx] / out.assets[i].close[idx - 1])).toBeCloseTo(Math.log(s.assets[i].close[idx] / s.assets[i].close[idx - 1]), 12);
      }
    }
  });

  it("sıfır şoklu varlığa ve girdiye dokunmaz", () => {
    expect(out.assets[2].close).toEqual(s.assets[2].close);
    const fresh = makeScenario();
    expect(s.assets[0].close).toEqual(fresh.assets[0].close);
  });

  it("şoklu senaryoda benchmark kopyası yine 100 alır", () => {
    const shocked = applyShocks(s, generateShocks(s, "seed"));
    const bench = benchmarkValues(shocked, CFG);
    let st = newGame(shocked, CFG);
    for (const t of [[25, 25, 25, 25], ...Array(5).fill([null, null, null, null])] as Targets[]) st = playRound(st, shocked, CFG, t, bench);
    expect(computeScore(st.values, bench, shocked.cashGrowth, CFG.score).score).toBe(100);
  });
});
