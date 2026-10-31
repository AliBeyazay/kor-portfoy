/**
 * Kurgusal "Başkan açıklamaları" ve fiyat şokları.
 *
 * Her turun sonunda (son tur hariç) bir açıklama yapılır; etkisi bir sonraki turun
 * 5 gününe yayılarak o turdan itibaren fiyatlara kalıcı olarak eklenir. Açıklamalar
 * tamamen kurgudur. Seçim ve tepki büyüklüğü tohumdan deterministik olarak türetilir:
 * aynı gün herkes aynı açıklamaları ve aynı fiyatları görür.
 */
import { EXTRA_COMMENTARY, EXTRA_EVENTS } from "./events-extra";
import { cyrb53, mulberry32 } from "./rng";
import type { Scenario } from "./types";

/** Etki anahtarı = varlığın maliyet profili. Değer: tur boyunca beklenen toplam hareket. */
export type EffectKey = "bist_hisse" | "abd_hisse_etf" | "altin" | "tahvil_etf" | "kripto" | "doviz" | "petrol";

export interface MarketEvent {
  id: string;
  text: string;
  effects: Partial<Record<EffectKey, number>>;
}

const BASE_EVENTS: MarketEvent[] = [
  { id: "iran-savas", text: "İran'a savaş ilan ettim!", effects: { abd_hisse_etf: -0.07, bist_hisse: -0.09, altin: 0.06, tahvil_etf: 0.03, kripto: -0.08, doviz: 0.04, petrol: 0.14 } },
  { id: "btc-rezerv", text: "Bitcoin'i ABD'nin resmi rezervi yapıyorum. Çok büyük, çok güzel!", effects: { kripto: 0.22, altin: -0.02, abd_hisse_etf: 0.01 } },
  { id: "cin-vergi", text: "Çin mallarına %200 gümrük vergisi geliyor!", effects: { abd_hisse_etf: -0.06, bist_hisse: -0.04, altin: 0.03, tahvil_etf: 0.01, kripto: -0.06, doviz: 0.02, petrol: -0.05 } },
  { id: "fed-sifir", text: "Fed faizleri hemen sıfıra indirmeli, yoksa başkanı kovarım!", effects: { abd_hisse_etf: 0.04, bist_hisse: 0.03, altin: 0.05, tahvil_etf: 0.03, kripto: 0.1, doviz: 0.01, petrol: 0.03 } },
  { id: "kripto-yasak", text: "Kripto borsalarını kapatıyoruz. Hepsi dolandırıcılık!", effects: { kripto: -0.25, abd_hisse_etf: -0.01, altin: 0.02 } },
  { id: "cin-anlasma", text: "Çin'le tarihi bir ticaret anlaşması imzaladık, herkes kazanacak!", effects: { abd_hisse_etf: 0.06, bist_hisse: 0.04, altin: -0.03, tahvil_etf: -0.01, kripto: 0.05, doviz: -0.01, petrol: 0.04 } },
  { id: "turkiye-anlasma", text: "Türkiye ile muhteşem bir anlaşma yaptık. Harika bir ülke!", effects: { bist_hisse: 0.08, doviz: -0.03, abd_hisse_etf: 0.01 } },
  { id: "turk-celik", text: "Türk çeliğine uygulanan vergiyi ikiye katlıyorum!", effects: { bist_hisse: -0.08, doviz: 0.06, altin: 0.02 } },
  { id: "guclu-dolar", text: "Dolar dünyanın kralı olacak. Güçlü dolar!", effects: { doviz: 0.04, altin: -0.04, kripto: -0.05, abd_hisse_etf: 0.01, tahvil_etf: -0.01, petrol: -0.04 } },
  { id: "altin-standardi", text: "Altın standardına geri dönüyoruz. Altın en iyisi!", effects: { altin: 0.1, tahvil_etf: -0.03, kripto: 0.03, abd_hisse_etf: -0.02 } },
  { id: "borc-odeme", text: "Devlet borcunu ödemeyebiliriz, bakacağız...", effects: { tahvil_etf: -0.08, abd_hisse_etf: -0.05, altin: 0.06, kripto: 0.06, bist_hisse: -0.03, doviz: 0.02 } },
  { id: "teknoloji", text: "Büyük teknoloji şirketlerini parçalayacağız!", effects: { abd_hisse_etf: -0.07, kripto: -0.02, tahvil_etf: 0.01 } },
  { id: "vergi-indirimi", text: "Vergileri yarıya indiriyorum, borsa uçacak!", effects: { abd_hisse_etf: 0.07, bist_hisse: 0.02, tahvil_etf: -0.03, kripto: 0.04, petrol: 0.02 } },
  { id: "avrupa-vergi", text: "Avrupa'ya %50 vergi! Euro çok zayıflayacak.", effects: { abd_hisse_etf: -0.03, bist_hisse: -0.02, doviz: -0.03, altin: 0.02 } },
  { id: "golf", text: "Bugün sadece golf oynadım. Harika bir gündü.", effects: {} },
];

export const EVENTS: MarketEvent[] = [...BASE_EVENTS, ...EXTRA_EVENTS];

/* ------------------------------------------------------------------ */
/* Piyasa yorumları (kurgusal kurumlar)                                */
/* ------------------------------------------------------------------ */

/** Yorumcu kurumlar tamamen hayalidir; gerçek kurumlara söz atfedilmez. */
export const FIRMS = [
  "Galata Capital",
  "Boğaziçi Yatırım",
  "Wall Kartalı Research",
  "Anadolu Strateji",
  "Kuzey Yıldızı Fon",
  "Kapalıçarşı Analitik",
  "Manhattan Mavi Partners",
  "Pera Varlık Yönetimi",
];

export interface CommentLine {
  key?: EffectKey;
  /** Yorumun öngördüğü yön: +1 yükseliş, −1 düşüş. */
  dir?: 1 | -1;
  text: string;
}

const BASE_COMMENTARY: Record<string, CommentLine[]> = {
  "iran-savas": [
    { key: "petrol", dir: 1, text: "Körfez'de arz kesintisi riski petrolü uçurur; varil fiyatında sert yükseliş bekliyoruz." },
    { key: "abd_hisse_etf", dir: -1, text: "Savaş riski şirket kârlarını ve yapay zekâ yatırımlarını erteletebilir; ABD hisselerinde satış bekliyoruz." },
    { key: "altin", dir: 1, text: "Jeopolitik risk arttığında altın güvenli liman olur; altına talep artar." },
    { key: "kripto", dir: -1, text: "Riskten kaçış döneminde kripto da satılır; oynaklık yükselecek." },
    { key: "bist_hisse", dir: -1, text: "Bölgesel savaş riski Türk varlıklarına risk primi olarak yansır; BIST baskı altında kalabilir." },
    { key: "doviz", dir: 1, text: "Bölgesel gerilimde TL zayıflar; döviz yükselebilir." },
    { key: "tahvil_etf", dir: 1, text: "Yatırımcılar güvenli ABD tahvillerine kaçacaktır." },
  ],
  "btc-rezerv": [
    { key: "kripto", dir: 1, text: "Devlet alıcı olursa arz sıkışır; kripto için tarihi bir talep şoku." },
    { key: "altin", dir: -1, text: "Dijital altın anlatısı güçlenirse fiziki altından çıkış görebiliriz." },
    { key: "abd_hisse_etf", dir: 1, text: "Kripto şirketleri ve bankalar bu karardan kazançlı çıkabilir." },
  ],
  "cin-vergi": [
    { key: "petrol", dir: -1, text: "Ticaret savaşı küresel büyümeyi yavaşlatır; petrol talebi zayıflayabilir." },
    { key: "abd_hisse_etf", dir: -1, text: "Tedarik zinciri maliyetleri artar; çip ve yapay zekâ şirketlerinin marjları daralır." },
    { key: "bist_hisse", dir: -1, text: "Küresel ticaret yavaşlarsa gelişen piyasalar da etkilenir." },
    { key: "altin", dir: 1, text: "Ticaret savaşı belirsizliği altını destekler." },
    { key: "kripto", dir: -1, text: "Risk iştahı azalınca kripto ilk satılan varlıklardan olur." },
    { key: "doviz", dir: 1, text: "Gelişen piyasa paraları baskı altında kalabilir; TL zayıflayabilir." },
  ],
  "fed-sifir": [
    { key: "kripto", dir: 1, text: "Ucuz para kriptoya akar; likidite rallisi bekliyoruz." },
    { key: "altin", dir: 1, text: "Düşük faiz altın tutmanın fırsat maliyetini azaltır; altın için olumlu." },
    { key: "tahvil_etf", dir: 1, text: "Faiz beklentisi düşerse tahvil fiyatları yükselir." },
    { key: "abd_hisse_etf", dir: 1, text: "Düşük faiz teknoloji ve büyüme hisselerine yarar." },
    { key: "bist_hisse", dir: 1, text: "Küresel likidite gelişen piyasalara da yansır." },
  ],
  "kripto-yasak": [
    { key: "kripto", dir: -1, text: "Borsalar kapanırsa likidite kurur; kriptoda sert satış kaçınılmaz." },
    { key: "altin", dir: 1, text: "Kriptodan çıkan paranın bir kısmı altına dönebilir." },
  ],
  "cin-anlasma": [
    { key: "petrol", dir: 1, text: "Ticaret canlanırsa Çin'in enerji talebi artar; petrol için olumlu." },
    { key: "abd_hisse_etf", dir: 1, text: "Ticaret barışı şirket kârları için olumlu; teknoloji hisseleri öne çıkabilir." },
    { key: "bist_hisse", dir: 1, text: "Küresel ticaretin canlanması gelişen piyasalara yarar." },
    { key: "altin", dir: -1, text: "Belirsizlik azalınca güvenli limana ihtiyaç düşer; altın geri çekilebilir." },
    { key: "kripto", dir: 1, text: "Risk iştahı artınca kripto da yükselir." },
  ],
  "turkiye-anlasma": [
    { key: "bist_hisse", dir: 1, text: "İhracatçılar ve bankalar için olumlu; BIST'e yabancı girişi bekliyoruz." },
    { key: "doviz", dir: -1, text: "Yabancı sermaye girişi TL'yi destekler; döviz gerileyebilir." },
  ],
  "turk-celik": [
    { key: "bist_hisse", dir: -1, text: "Çelik ihracatçıları başta olmak üzere BIST'te satış baskısı beklenir." },
    { key: "doviz", dir: 1, text: "Ticaret gerilimi TL üzerinde baskı yaratır." },
    { key: "altin", dir: 1, text: "Yerli yatırımcı belirsizlikte altına yönelir." },
  ],
  "guclu-dolar": [
    { key: "petrol", dir: -1, text: "Petrol dolarla fiyatlanır; güçlü dolar varil fiyatını baskılar." },
    { key: "doviz", dir: 1, text: "Güçlü dolar politikası gelişen piyasa paralarını zayıflatır." },
    { key: "altin", dir: -1, text: "Dolar güçlenince dolar bazlı altın baskılanır." },
    { key: "kripto", dir: -1, text: "Güçlü dolar ortamında kripto zorlanır." },
  ],
  "altin-standardi": [
    { key: "altin", dir: 1, text: "Merkez bankaları altın biriktirmeye koşar; altında yeni zirveler görebiliriz." },
    { key: "tahvil_etf", dir: -1, text: "Para politikasının sertleşeceği beklentisiyle tahviller değer kaybedebilir." },
    { key: "abd_hisse_etf", dir: -1, text: "Sıkı para rejimi hisse değerlemelerini baskılar." },
  ],
  "borc-odeme": [
    { key: "tahvil_etf", dir: -1, text: "Temerrüt ihtimali bile tahvil fiyatlarını sert düşürür." },
    { key: "altin", dir: 1, text: "Devlet borcuna güven sarsılırsa altın en büyük kazanan olur." },
    { key: "kripto", dir: 1, text: "'Devletsiz para' anlatısı kriptoya alım getirebilir." },
    { key: "abd_hisse_etf", dir: -1, text: "Borçlanma maliyeti artarsa hisseler de zarar görür." },
  ],
  teknoloji: [
    { key: "abd_hisse_etf", dir: -1, text: "Yapay zekâ yatırımı yapan dev şirketler hedefte; teknoloji ağırlıklı satış bekliyoruz." },
    { key: "tahvil_etf", dir: 1, text: "Hisseden çıkan para tahvillere kayabilir." },
  ],
  "vergi-indirimi": [
    { key: "abd_hisse_etf", dir: 1, text: "Kurumlar vergisi indirimi doğrudan kâra yansır; hisseler için olumlu." },
    { key: "tahvil_etf", dir: -1, text: "Bütçe açığı büyür, daha fazla tahvil ihracı gerekir; tahvil fiyatları düşebilir." },
    { key: "kripto", dir: 1, text: "Risk iştahı artarsa kripto da nasibini alır." },
  ],
  "avrupa-vergi": [
    { key: "abd_hisse_etf", dir: -1, text: "Avrupa'ya satış yapan ABD şirketleri karşı vergiyle karşılaşabilir." },
    { key: "doviz", dir: -1, text: "Euro zayıflarsa TL karşısında kurlarda geri çekilme görebiliriz." },
    { key: "altin", dir: 1, text: "Ticaret savaşı belirsizliği altını destekler." },
  ],
  golf: [
    { text: "Haber yoksa iyi haberdir; piyasa kendi gündemine dönebilir." },
    { text: "Sessiz günler pozisyonları gözden geçirmek için iyi bir fırsat." },
  ],
};

const COMMENTARY: Record<string, CommentLine[]> = { ...BASE_COMMENTARY, ...EXTRA_COMMENTARY };

export interface MarketComment {
  firm: string;
  text: string;
  /** Yorumun hakkında konuştuğu varlığın indeksi (yönlü yorumlarda). */
  asset?: number;
  dir?: 1 | -1;
  contrarian?: boolean;
}

/**
 * Açıklamanın altındaki 3 kurgusal piyasa yorumu: en çok etkilenen varlıklar hakkında
 * 2 "beklenti" yorumu ve 1 ters görüş. Yorumlar beklenen etkiye dayanır, gerçekleşene değil;
 * piyasa ters tepki verirse beklenti yorumları yanılır, ters görüş haklı çıkar.
 */
export function marketComments(s: Scenario, shock: Shock, seed: string): MarketComment[] {
  const ev = EVENTS.find((e) => e.id === shock.eventId);
  const lines = COMMENTARY[shock.eventId] ?? [];
  const rnd = mulberry32(cyrb53(`yorum:${seed}:${s.id}:${shock.afterRound}`));
  const firms = FIRMS.slice();
  const nextFirm = () => firms.splice(Math.floor(rnd() * firms.length), 1)[0];
  const indexOf = (key: EffectKey) => s.assets.findIndex((a) => a.costProfile === key);
  const strength = (key?: EffectKey) => (key && ev ? Math.abs(ev.effects[key] ?? 0) : 0);

  const present = lines
    .filter((l) => !l.key || indexOf(l.key) >= 0)
    .sort((a, b) => strength(b.key) - strength(a.key));
  const out: MarketComment[] = present.slice(0, 2).map((l) => ({
    firm: nextFirm(),
    text: l.text,
    asset: l.key ? indexOf(l.key) : undefined,
    dir: l.dir,
  }));

  // Bu senaryodaki varlıklardan en çok etkilenecek olan
  const main = s.assets
    .map((a, i) => ({ i, e: ev?.effects[a.costProfile as EffectKey] ?? 0 }))
    .filter((x) => x.e !== 0)
    .sort((a, b) => Math.abs(b.e) - Math.abs(a.e))[0];

  if (main && !out.some((c) => c.asset === main.i)) {
    const dir = main.e > 0 ? 1 : -1;
    out.unshift({
      firm: nextFirm(),
      text: `${s.assets[main.i].label} tarafında ${dir > 0 ? "yükseliş" : "düşüş"} bekliyoruz; açıklama doğrudan bu varlığı etkiler.`,
      asset: main.i,
      dir,
    });
    out.splice(2);
  }
  if (main) {
    const dir = main.e > 0 ? -1 : 1;
    out.push({
      firm: nextFirm(),
      text: `Piyasa bu tür açıklamalara alıştı; ${s.assets[main.i].label} için tepkinin tersine dönmesini bekliyoruz.`,
      asset: main.i,
      dir,
      contrarian: true,
    });
  } else if (out.length < 3) {
    out.push({ firm: nextFirm(), text: "Bu açıklamanın portföydeki varlıklara doğrudan etkisini sınırlı görüyoruz." });
  }
  return out;
}

/** Yönlü bir yorum haklı çıktı mı? Yönsüz yorumlar için null. */
export function commentWasRight(c: MarketComment, shock: Shock): boolean | null {
  if (c.asset === undefined || c.dir === undefined) return null;
  const r = shock.realized[c.asset];
  return r !== 0 && Math.sign(r) === c.dir;
}

/** Şokun 5 güne dağılımı: etkinin çoğu ilk günlerde fiyatlanır. */
export const DAY_WEIGHTS = [0.4, 0.25, 0.15, 0.1, 0.1];
/** Piyasanın beklenenin tersine tepki verme olasılığı. */
export const REVERSAL_PROB = 0.15;

export interface Shock {
  /** Açıklamanın yapıldığı tur (1..rounds-1); etkisi bir sonraki turun günlerine yayılır. */
  afterRound: number;
  eventId: string;
  text: string;
  /** Varlık indeksine göre tur boyunca gerçekleşen toplam şok (ör. −0,07 = %7 düşüş). */
  realized: number[];
  reversed: boolean;
}

/** Tohumdan deterministik açıklama dizisi: her tur için farklı bir olay. */
export function generateShocks(s: Scenario, seed: string): Shock[] {
  const rnd = mulberry32(cyrb53(`baskan:${seed}:${s.id}`));
  const pool = EVENTS.slice();
  const out: Shock[] = [];
  for (let r = 1; r < s.rounds; r++) {
    const ev = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const strength = 0.4 + 1.1 * rnd(); // 0,4–1,5 kat
    const reversed = Object.keys(ev.effects).length > 0 && rnd() < REVERSAL_PROB;
    const sign = reversed ? -0.5 : 1;
    const realized = s.assets.map((a) => {
      const base = ev.effects[a.costProfile as EffectKey] ?? 0;
      const jitter = 0.75 + 0.5 * rnd(); // varlık başına ±%25
      return base * strength * sign * jitter;
    });
    out.push({ afterRound: r, eventId: ev.id, text: ev.text, realized, reversed });
  }
  return out;
}

/**
 * Şokları fiyatlara uygular ve yeni bir senaryo döndürür (girdi değişmez).
 * `afterRound = r` olan şok, r. turun son karar gününden SONRAKİ günlerden başlar;
 * o güne kadarki fiyatlar aynı kalır (ileriye bakma yok).
 */
export function applyShocks(s: Scenario, shocks: Shock[]): Scenario {
  const t0 = s.historyDays - 1;
  const n = s.assets[0].close.length;
  // Ağırlıkların kümülatif toplamı; tur bittikten sonra şok kalıcıdır (1).
  const cum = DAY_WEIGHTS.map((_, j) => DAY_WEIGHTS.slice(0, j + 1).reduce((a, b) => a + b, 0));
  const logMult = s.assets.map(() => new Array<number>(n).fill(0));
  for (const sh of shocks) {
    const announced = t0 + sh.afterRound * s.roundDays; // açıklamanın yapıldığı kapanış
    sh.realized.forEach((R, i) => {
      if (R === 0) return;
      const total = Math.log(1 + R);
      for (let idx = announced + 1; idx < n; idx++) {
        const j = idx - announced - 1;
        logMult[i][idx] += total * (j < cum.length ? cum[j] : 1);
      }
    });
  }
  return {
    ...s,
    assets: s.assets.map((a, i) => ({ ...a, close: a.close.map((p, idx) => p * Math.exp(logMult[i][idx])) })),
  };
}
