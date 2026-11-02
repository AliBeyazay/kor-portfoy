/**
 * Skor tablosu takma adı kuralları. Aynı kurallar firestore.rules içinde de var:
 * birini değiştirirsen ötekini de değiştir.
 */
export const NICK_MIN = 3;
export const NICK_MAX = 16;
const NICK_RE = /^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]+( [A-Za-z0-9_ÇĞİÖŞÜçğıöşü]+)*$/;

/** Baştaki/sondaki boşlukları atar, iç boşlukları teke indirir. */
export function cleanNick(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function validNick(nick: string): boolean {
  return nick.length >= NICK_MIN && nick.length <= NICK_MAX && NICK_RE.test(nick);
}

/** Benzersizlik anahtarı: "Ali Veli" ile "ali_veli" aynı ad sayılır. */
export function nickKey(nick: string): string {
  return nick.toLocaleLowerCase("tr-TR").replace(/ /g, "_");
}

/** Firestore belge kimliğinde kullanılabilir oyun anahtarı (oyun başına tek kayıt). */
export function safeGameKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 64);
}
