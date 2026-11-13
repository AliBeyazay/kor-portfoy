import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { COMMENT_TEMPLATES, EVENTS, FIRMS, trSignedPct, trTl, WORLD_NEWS, type ScenarioFile } from "../engine";
import { EXTRA_COMMENTARY } from "../engine/events-extra";
import scenarios from "../data/scenarios.json";
import { localizeFile, translateNote } from "../ui/content";
import { CONTENT_EN, UI_EN } from "./en";
import { detectLang, setLangForTest, t, tc } from "./index";
import { CONTENT_ZH, UI_ZH } from "./zh";

const root = join(__dirname, "..");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const sources = walk(root).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) && !/[\\/]i18n[\\/]/.test(f));
const read = (f: string) => readFileSync(f, "utf8");
const strLit = (s: string) => JSON.parse(s.startsWith("'") ? `"${s.slice(1, -1).replace(/"/g, '\\"')}"` : s) as string;

/** Kodda t("...") ile çevrilen tüm Türkçe metinler ve dolaylı yoldan çevrilenler. */
function uiKeys(): string[] {
  const keys = new Set<string>();
  for (const f of sources) {
    const src = read(f);
    for (const m of src.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) keys.add(strLit(m[1]));
    if (f.endsWith("rooms.ts")) for (const m of src.matchAll(/this\.err\(connId, ("[^"]+")\)/g)) keys.add(strLit(m[1]));
    // Giriş hataları da t(a.error) ile dolaylı çevrilir
    if (/online[\\/]auth\.ts$/.test(f)) for (const m of src.matchAll(/error: ("[^"]+")/g)) keys.add(strLit(m[1]));
    if (f.endsWith("useMultiplayer.ts")) for (const m of src.matchAll(/(?:return|error:) ("[^"]+")/g)) keys.add(strLit(m[1]));
    if (f.endsWith("scenes.tsx")) for (const m of src.matchAll(/name: ("[^"]+")/g)) keys.add(strLit(m[1]));
  }
  Object.values(COMMENT_TEMPLATES).forEach((x) => keys.add(x));
  return [...keys];
}

function contentKeys(): string[] {
  const keys = new Set<string>();
  const add = (s?: string) => s && keys.add(s);
  EVENTS.forEach((e) => add(e.text));
  WORLD_NEWS.forEach((h) => (add(h.text), add(h.region)));
  FIRMS.forEach(add);
  // Yorum satırları events.ts içinde dışa aktarılmıyor: kaynak metinden ve ek yorumlardan topla
  for (const m of read(join(root, "engine/events.ts")).matchAll(/text: ("(?:[^"\\]|\\.)*")/g)) add(strLit(m[1]));
  Object.values(EXTRA_COMMENTARY).flat().forEach((l) => add(l.text));
  const file = scenarios as unknown as ScenarioFile;
  for (const s of file.scenarios) {
    s.assets.forEach((a) => (add(a.label), add(a.hint)));
    s.meta.famousPeriods.forEach(add);
    s.reveal.assets.forEach((a) => (add(a.name), add(a.source)));
  }
  for (const line of read(join(root, "../../pipeline/config/period_events.yaml")).split("\n")) {
    const m = line.match(/text: (".*")\}\s*$/);
    if (m) add(JSON.parse(m[1]));
  }
  const ticker = JSON.parse(read(join(root, "../public/ticker.json"))) as { items: { label: string }[] };
  ticker.items.forEach((i) => add(i.label));
  return [...keys];
}

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

describe("çeviriler", () => {
  afterEach(() => setLangForTest("tr"));

  for (const [name, ui, content] of [
    ["İngilizce", UI_EN, CONTENT_EN],
    ["Çince", UI_ZH, CONTENT_ZH],
  ] as const) {
    it(`${name}: tüm arayüz metinleri çevrilmiş, {değişken}ler korunmuş`, () => {
      const missing = uiKeys().filter((k) => !ui[k]);
      expect(missing).toEqual([]);
      for (const [k, v] of Object.entries(ui)) expect(placeholders(v), k).toBe(placeholders(k));
    });

    it(`${name}: tüm oyun içeriği çevrilmiş`, () => {
      expect(contentKeys().filter((k) => !content[k])).toEqual([]);
    });
  }

  it("dil tarayıcıdan seçilir", () => {
    expect(detectLang(["tr-TR", "en"])).toBe("tr");
    expect(detectLang(["zh-CN"])).toBe("zh");
    expect(detectLang(["zh-TW"])).toBe("zh");
    expect(detectLang(["de-DE", "en-US"])).toBe("en");
    expect(detectLang(["fr"])).toBe("en");
  });

  it("t ve tc seçili dile göre çalışır, eksik metin Türkçe kalır", async () => {
    expect(t("TUR {n}", { n: 3 })).toBe("TUR 3");
    await setLangForTest("en");
    expect(t("TUR {n}", { n: 3 })).toBe("ROUND 3");
    expect(tc("Altın")).toBe("Gold");
    expect(t("çevirisi olmayan metin")).toBe("çevirisi olmayan metin");
    await setLangForTest("zh");
    expect(t("TUR {n}", { n: 3 })).toBe("第3轮");
  });

  it("sayılar dile göre biçimlenir", async () => {
    expect(trSignedPct(0.084)).toBe("+%8,4");
    expect(trTl(123456)).toBe("123.456 TL");
    await setLangForTest("en");
    expect(trSignedPct(0.084)).toBe("+8.4%");
    expect(trTl(123456)).toBe("123,456 TL");
  });

  it("dönem notları tamamen çevrilir", async () => {
    const file = scenarios as unknown as ScenarioFile;
    for (const lang of ["en", "zh"] as const) {
      await setLangForTest(lang);
      for (const s of file.scenarios) {
        const note = translateNote(s.reveal.note);
        // Türkçe ay adı ya da kalıp kelimesi kalmamalı
        expect(note, s.id).not.toMatch(/Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|oyun boyunca|tarihinde/);
      }
    }
  });

  it("senaryo dosyası çevrilince sayısal veri değişmez", async () => {
    await setLangForTest("en");
    const file = scenarios as unknown as ScenarioFile;
    const out = localizeFile(file);
    expect(out.scenarios[0].assets[0].close).toBe(file.scenarios[0].assets[0].close);
    expect(out.scenarios.flatMap((s) => s.assets.map((a) => a.label)).some((l) => /[ğüşıöçİ]/.test(l))).toBe(false);
  });
});
