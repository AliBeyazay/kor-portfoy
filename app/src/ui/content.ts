/**
 * Oyun verisinin (senaryolar, yorumlar, tarihler) seçili dile çevrilmesi.
 * Senaryo dosyası Türkçe üretilir (pipeline); yüklenince bir kez çevrilir (localizeFile).
 */
import { COMMENT_TEMPLATES, type MarketComment, type ScenarioFile } from "../engine";
import { getLang, t, tc } from "../i18n";

const MONTHS: Record<"tr" | "en" | "zh", string[]> = {
  tr: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  zh: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
};
const TR_MONTHS = MONTHS.tr;

function dateParts(d: number, m: number, y: number): string {
  const lang = getLang();
  if (lang === "zh") return `${y}年${m}月${d}日`;
  if (lang === "en") return `${d} ${MONTHS.en[m - 1]} ${y}`;
  return `${d} ${TR_MONTHS[m - 1]} ${y}`;
}

/** "2010-06-28" → "28 Haziran 2010" / "28 June 2010" / "2010年6月28日". */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return dateParts(d, m, y);
}

/** Kısa ay adı (fiyat şeridi için). */
export function monthName(m: number): string {
  return MONTHS[getLang()][m - 1];
}

export function commentText(c: MarketComment): string {
  if (getLang() === "tr") return c.text;
  if (c.template) {
    const asset = c.asset === undefined ? "" : currentLabels[c.asset] ?? "";
    return t(COMMENT_TEMPLATES[c.template], { asset });
  }
  return tc(c.text);
}

/** Şablonlu yorumlarda kullanılan, o anki senaryonun (çevrilmiş) varlık adları. */
let currentLabels: string[] = [];
export function setCommentLabels(labels: string[]) {
  currentLabels = labels;
}

/* ---------- Dönem notu: satır kalıpları + tarihî olay çevirileri ---------- */

const TR_DATE = "(\\d{1,2}) (" + TR_MONTHS.join("|") + ") (\\d{4})";
const dateOf = (d: string, m: string, y: string) => dateParts(Number(d), TR_MONTHS.indexOf(m) + 1, Number(y));

/** Türkçe sayı ("1,5720", "%7", "−%10,5") → seçili dile. */
function num(s: string): string {
  if (getLang() === "tr") return s;
  return s
    .replace(/(\d)\.(\d{3})/g, "$1\u0000$2")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\u0000/g, ",")
    .replace(/([−+]?)%([\d.,]+)/g, "$1$2%");
}

const NOTE_RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    new RegExp(`^Grafikler ${TR_DATE} tarihinde başlıyor; oyun ${TR_DATE} – ${TR_DATE} arasını kapsıyor\\.$`),
    (m) =>
      t("Grafikler {a} tarihinde başlıyor; oyun {b} – {c} arasını kapsıyor.", {
        a: dateOf(m[1], m[2], m[3]),
        b: dateOf(m[4], m[5], m[6]),
        c: dateOf(m[7], m[8], m[9]),
      }),
  ],
  [
    /^TCMB politika faizi oyun boyunca (\S+) seviyesinde sabit kaldı\.$/,
    (m) => t("TCMB politika faizi oyun boyunca {a} seviyesinde sabit kaldı.", { a: num(m[1]) }),
  ],
  [
    /^TCMB politika faizi oyun boyunca (\S+) seviyesinden (\S+) seviyesine yükseldi\.$/,
    (m) => t("TCMB politika faizi oyun boyunca {a} seviyesinden {b} seviyesine yükseldi.", { a: num(m[1]), b: num(m[2]) }),
  ],
  [
    /^TCMB politika faizi oyun boyunca (\S+) seviyesinden (\S+) seviyesine indi\.$/,
    (m) => t("TCMB politika faizi oyun boyunca {a} seviyesinden {b} seviyesine indi.", { a: num(m[1]), b: num(m[2]) }),
  ],
  [/^Dolar\/TL oyun boyunca (\S+) → (\S+) \((\S+)\)\.$/, (m) => t("Dolar/TL oyun boyunca {a} → {b} ({c}).", { a: num(m[1]), b: num(m[2]), c: num(m[3]) })],
  [new RegExp(`^${TR_DATE}: (.+)$`), (m) => `${dateOf(m[1], m[2], m[3])}: ${tc(m[4])}`],
];

export function translateNote(note: string): string {
  if (getLang() === "tr") return note;
  return note
    .split("\n")
    .map((line) => {
      for (const [re, f] of NOTE_RULES) {
        const m = line.match(re);
        if (m) return f(m);
      }
      return line;
    })
    .join("\n");
}

/** Senaryo dosyasındaki görünen metinleri seçili dile çevirir (sayısal veri aynı kalır). */
export function localizeFile(file: ScenarioFile): ScenarioFile {
  if (getLang() === "tr") return file;
  return {
    ...file,
    scenarios: file.scenarios.map((s) => ({
      ...s,
      assets: s.assets.map((a) => ({ ...a, label: tc(a.label), hint: tc(a.hint) })),
      meta: { ...s.meta, famousPeriods: s.meta.famousPeriods.map(tc) },
      reveal: {
        ...s.reveal,
        assets: s.reveal.assets.map((a) => ({ ...a, name: tc(a.name), source: tc(a.source) })),
        note: translateNote(s.reveal.note),
      },
    })),
  };
}
