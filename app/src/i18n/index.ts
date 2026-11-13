/**
 * Dil desteği: Türkçe (kaynak), İngilizce ve Basitleştirilmiş Çince.
 *
 * Metinler kodda Türkçe yazılır ve `t("Türkçe metin")` ile çevrilir; çeviriler Türkçe metni
 * anahtar olarak kullanır (ui.en.ts, ui.zh.ts, content.*.ts). Çevirisi olmayan metin Türkçe kalır;
 * i18n.test.ts tüm `t(...)` çağrılarının ve oyun içeriğinin çevrildiğini denetler.
 *
 * Dil ilk açılışta tarayıcı dilinden seçilir (Türkçe → TR, Çince → 中文, diğerleri → EN) ve
 * localStorage'da saklanır. Dil değişince sayfa yeniden yüklenir: tüm ekranlar ve sayı biçimleri
 * baştan yeni dille çizilir (normal oyunun ilerlemesi kayıtlı olduğu için kaybolmaz).
 */
import { setNumberStyle } from "../engine/format";

export type Lang = "tr" | "en" | "zh";
export const LANGS: { id: Lang; label: string }[] = [
  { id: "tr", label: "TR" },
  { id: "en", label: "EN" },
  { id: "zh", label: "中文" },
];

const KEY = "bdk.lang";

export function detectLang(navLangs: readonly string[]): Lang {
  for (const l of navLangs) {
    const code = l.toLowerCase();
    if (code.startsWith("tr")) return "tr";
    if (code.startsWith("zh")) return "zh";
    if (code.startsWith("en")) return "en";
  }
  return navLangs.length === 0 ? "tr" : "en";
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "tr" || saved === "en" || saved === "zh") return saved;
  } catch {
    /* depolama kapalı */
  }
  if (typeof navigator === "undefined") return "tr";
  return detectLang(navigator.languages?.length ? navigator.languages : [navigator.language ?? ""]);
}

let lang: Lang = typeof window === "undefined" ? "tr" : initialLang();
setNumberStyle(lang === "tr" ? "tr" : "en");
if (typeof document !== "undefined") document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;

export const getLang = () => lang;

/** Dili kaydeder ve sayfayı yeniden yükler. */
export function setLang(next: Lang) {
  if (next === lang) return;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* depolama kapalı: yalnızca bu oturum */
  }
  lang = next;
  window.location.reload();
}

/** Seçili dilin çevirileri (Türkçede boş). Yalnızca seçili dilin dosyası indirilir. */
let ui: Record<string, string> = {};
let content: Record<string, string> = {};

async function loadDicts(l: Lang) {
  if (l === "en") ({ UI_EN: ui, CONTENT_EN: content } = await import("./en"));
  else if (l === "zh") ({ UI_ZH: ui, CONTENT_ZH: content } = await import("./zh"));
  else [ui, content] = [{}, {}];
}

/** Uygulama çizilmeden önce çağrılır (main.tsx). Yüklenemezse metinler Türkçe kalır. */
export async function loadLang() {
  try {
    await loadDicts(lang);
  } catch {
    /* çevrimdışı ve önbellekte yok: Türkçe */
  }
  // Sekme başlığı da seçili dilde
  if (typeof document !== "undefined") document.title = t("Başkan Dedi Ki");
}

/** Yalnızca testler için: dili yeniden yüklemeden değiştirir. */
export async function setLangForTest(next: Lang) {
  lang = next;
  setNumberStyle(next === "tr" ? "tr" : "en");
  await loadDicts(next);
}

function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Arayüz metni: Türkçe kaynak metin + isteğe bağlı {değişken}ler. */
export function t(tr: string, vars?: Record<string, string | number>): string {
  return fill(ui[tr] ?? tr, vars);
}

/** Oyun içeriği (açıklama, yorum, haber, varlık adı…): Türkçe metnin çevirisi, yoksa kendisi. */
export function tc(tr: string): string {
  return (tr && content[tr]) || tr;
}

/** Türkçe büyük harfe çevrilmiş metinler için dile uygun büyük harf. */
export function upper(s: string): string {
  return lang === "tr" ? s.toLocaleUpperCase("tr-TR") : s.toUpperCase();
}
