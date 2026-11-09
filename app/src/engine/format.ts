/**
 * Ortamdan bağımsız sayı biçimleri (Intl'e güvenmeden; testlerde aynı çıktı).
 * Varsayılan Türkçe biçim ("1.234,5", "+%8,4"); İngilizce/Çince arayüzde "1,234.5", "+8.4%".
 * Fonksiyon adları tarihsel olarak "tr" ile başlar.
 */

let style: "tr" | "en" = "tr";

/** Arayüz dili değişince çağrılır (bkz. i18n). */
export function setNumberStyle(s: "tr" | "en") {
  style = s;
}

export function trNumber(x: number, digits = 0): string {
  const fixed = Math.abs(x).toFixed(digits);
  const [int, frac] = fixed.split(".");
  const [group, dec] = style === "tr" ? [".", ","] : [",", "."];
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const sign = x < 0 && Number(fixed) !== 0 ? "−" : "";
  return sign + grouped + (frac ? dec + frac : "");
}

/** Yüzde işaretini dile göre öne ("%8,4") ya da arkaya ("8.4%") koyar. */
function pct(num: string) {
  return style === "tr" ? `%${num}` : `${num}%`;
}

/** 0.084 → "+%8,4"; işaret her zaman yazılır. */
export function trSignedPct(x: number, digits = 1): string {
  const v = x * 100;
  const rounded = Number(Math.abs(v).toFixed(digits));
  const sign = rounded === 0 ? "" : v < 0 ? "−" : "+";
  return `${sign}${pct(trNumber(rounded, digits))}`;
}

export function trPct(x: number, digits = 1): string {
  return pct(trNumber(x * 100, digits));
}

/** Ağırlık gibi zaten yüzde olan sayılar için: 35 → "%35" / "35%". */
export function pctOf(x: number, digits = 0): string {
  return pct(trNumber(x, digits));
}

export function trTl(x: number): string {
  return `${trNumber(x, 0)} TL`;
}
