/** Ortamdan bağımsız Türkçe sayı biçimleri (Intl'e güvenmeden; testlerde aynı çıktı). */

export function trNumber(x: number, digits = 0): string {
  const fixed = Math.abs(x).toFixed(digits);
  const [int, frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = x < 0 && Number(fixed) !== 0 ? "−" : "";
  return sign + grouped + (frac ? "," + frac : "");
}

/** 0.084 → "+%8,4"; işaret her zaman yazılır. */
export function trSignedPct(x: number, digits = 1): string {
  const v = x * 100;
  const rounded = Number(Math.abs(v).toFixed(digits));
  const sign = rounded === 0 ? "" : v < 0 ? "−" : "+";
  return `${sign}%${trNumber(rounded, digits)}`;
}

export function trPct(x: number, digits = 1): string {
  return `%${trNumber(x * 100, digits)}`;
}

export function trTl(x: number): string {
  return `${trNumber(x, 0)} TL`;
}
