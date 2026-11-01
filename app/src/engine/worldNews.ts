/**
 * Kurgusal dünya ekonomi gündemi: açıklama ekranında Başkan'ın sözlerinin yanında
 * gösterilen manşetler. Haberler tamamen kurgudur, gerçek bir tarihe ait değildir.
 *
 * Her manşet küçük bir fiyat etkisi taşır ve açıklamayla aynı tura (sonraki 5 gün)
 * yayılır. Ana etki Başkan'dan gelir; haberler daha küçük ama yön gösteren sinyallerdir.
 * Seçim ve etki büyüklüğü tohumdan deterministiktir: aynı oyunu oynayan herkes aynı
 * manşetleri ve aynı fiyatları görür.
 */
import { cyrb53, mulberry32 } from "./rng";
import type { Scenario } from "./types";
import type { EffectKey, Shock } from "./events";

export type NewsRegion = "JAPONYA" | "AVRUPA" | "ÇİN" | "İNGİLTERE" | "ENERJİ" | "GIDA" | "GELİŞEN PİYASALAR" | "KÜRESEL";

export interface WorldHeadline {
  region: NewsRegion;
  text: string;
  /** Tur boyunca beklenen toplam hareket (Başkan açıklamalarından belirgin biçimde küçük). */
  effects: Partial<Record<EffectKey, number>>;
}

export const WORLD_NEWS: WorldHeadline[] = [
  { region: "JAPONYA", text: "Japonya Merkez Bankası politika faizini 25 baz puan artırdı; yen değer kazandı.", effects: { abd_hisse_etf: -0.02, kripto: -0.03, bist_hisse: -0.01, altin: 0.01, tahvil_etf: -0.01 } },
  { region: "JAPONYA", text: "Japonya Merkez Bankası faizi sabit tuttu, tahvil alımlarını azaltma sinyali verdi.", effects: { tahvil_etf: -0.01, abd_hisse_etf: -0.01 } },
  { region: "JAPONYA", text: "Japonya'da enflasyon beklentiyi aştı; yeni faiz artışı konuşuluyor.", effects: { tahvil_etf: -0.01, abd_hisse_etf: -0.01, kripto: -0.015 } },
  { region: "JAPONYA", text: "Güçlü yen nedeniyle Japon ihracatçılar kâr tahminlerini düşürdü.", effects: { abd_hisse_etf: -0.01, bist_hisse: -0.005 } },
  { region: "JAPONYA", text: "Japonya'da 10 yıllık tahvil faizi yılın zirvesine çıktı.", effects: { tahvil_etf: -0.02, abd_hisse_etf: -0.01, altin: 0.01 } },
  { region: "JAPONYA", text: "Tokyo borsasında teknoloji hisseleri sert satış gördü.", effects: { abd_hisse_etf: -0.02, kripto: -0.02 } },
  { region: "AVRUPA", text: "Avrupa Merkez Bankası faizi 25 baz puan indirdi.", effects: { bist_hisse: 0.02, abd_hisse_etf: 0.01, tahvil_etf: 0.01, kripto: 0.01 } },
  { region: "AVRUPA", text: "Avrupa Merkez Bankası faizi sabit tuttu, indirim için acele etmeyeceğini belirtti.", effects: { bist_hisse: -0.01, abd_hisse_etf: -0.01 } },
  { region: "AVRUPA", text: "Euro Bölgesi'nde enflasyon beklentinin altında kaldı.", effects: { tahvil_etf: 0.01, abd_hisse_etf: 0.01, bist_hisse: 0.01 } },
  { region: "AVRUPA", text: "Almanya'da sanayi üretimi üst üste üçüncü ay geriledi.", effects: { bist_hisse: -0.02, petrol: -0.01, tahvil_etf: 0.01 } },
  { region: "AVRUPA", text: "Avrupa Birliği büyük bir ortak savunma harcaması paketini onayladı.", effects: { bist_hisse: 0.02, abd_hisse_etf: 0.01 } },
  { region: "AVRUPA", text: "AB, Çin'den gelen elektrikli araçlara ek gümrük vergisi getirdi.", effects: { bist_hisse: 0.01, abd_hisse_etf: -0.01 } },
  { region: "AVRUPA", text: "Soğuk hava uyarısıyla Avrupa'da doğalgaz fiyatları yükseldi.", effects: { petrol: 0.02, bist_hisse: -0.01, doviz: 0.01 } },
  { region: "AVRUPA", text: "Fransa'da bütçe krizi büyüdü; Fransız tahvil faizleri yükseldi.", effects: { tahvil_etf: 0.01, altin: 0.01, bist_hisse: -0.01 } },
  { region: "AVRUPA", text: "AB ile Mercosur arasındaki ticaret anlaşması onaylandı.", effects: { abd_hisse_etf: 0.01, petrol: 0.01, emtia: -0.01 } },
  { region: "ÇİN", text: "Çin Merkez Bankası zorunlu karşılık oranını düşürdü.", effects: { petrol: 0.02, kripto: 0.02, bist_hisse: 0.01, abd_hisse_etf: 0.01 } },
  { region: "ÇİN", text: "Çin'de büyüme beklentinin altında kaldı; emtia fiyatları geriledi.", effects: { petrol: -0.03, altin: -0.01, bist_hisse: -0.01, emtia: -0.02 } },
  { region: "ÇİN", text: "Pekin, emlak sektörü için yeni bir destek paketi açıkladı.", effects: { petrol: 0.02, bist_hisse: 0.01, abd_hisse_etf: 0.01 } },
  { region: "ÇİN", text: "Çin'in ihracatı beklenmedik biçimde arttı.", effects: { petrol: 0.01, abd_hisse_etf: 0.01, bist_hisse: 0.01, emtia: 0.01 } },
  { region: "ÇİN", text: "Çin'de büyük bir emlak şirketi tahvil ödemesini kaçırdı.", effects: { petrol: -0.02, kripto: -0.02, abd_hisse_etf: -0.01, altin: 0.01 } },
  { region: "ÇİN", text: "Çin Merkez Bankası altın rezervlerini artırmaya devam etti.", effects: { altin: 0.03 } },
  { region: "ÇİN", text: "Çin'de tüketici fiyatları yeniden eksiye döndü.", effects: { petrol: -0.02, tahvil_etf: 0.01 } },
  { region: "ÇİN", text: "Çin, altyapı yatırımları için ek bütçe onayladı.", effects: { petrol: 0.02, bist_hisse: 0.01 } },
  { region: "İNGİLTERE", text: "İngiltere Merkez Bankası faizi sürpriz biçimde indirdi.", effects: { abd_hisse_etf: 0.01, tahvil_etf: 0.01, altin: 0.01 } },
  { region: "İNGİLTERE", text: "İngiltere'de enflasyon yeniden yükseldi; sterlin güçlendi.", effects: { tahvil_etf: -0.01, abd_hisse_etf: -0.01 } },
  { region: "ENERJİ", text: "OPEC+ üretim kesintisini üç ay daha uzattı.", effects: { petrol: 0.04, doviz: 0.01, bist_hisse: -0.01 } },
  { region: "ENERJİ", text: "OPEC+ üretimi artırma kararı aldı; petrol fiyatları geriledi.", effects: { petrol: -0.04, bist_hisse: 0.01, doviz: -0.01 } },
  { region: "ENERJİ", text: "ABD'de ham petrol stokları beklenenden fazla düştü.", effects: { petrol: 0.02 } },
  { region: "ENERJİ", text: "Kızıldeniz'de gemi saldırıları navlun ve sigorta maliyetlerini artırdı.", effects: { petrol: 0.02, altin: 0.01, bist_hisse: -0.01, emtia: 0.01 } },
  { region: "GIDA", text: "FAO gıda fiyat endeksi son iki yılın zirvesine çıktı.", effects: { emtia: 0.03, doviz: 0.005 } },
  { region: "GIDA", text: "Kuraklık ABD'de mısır ve buğday rekoltesini düşürdü.", effects: { emtia: 0.04 } },
  { region: "GIDA", text: "El Niño uyarısı: şeker ve kahve fiyatları yükseliyor.", effects: { emtia: 0.03 } },
  { region: "GIDA", text: "Karadeniz tahıl koridoru yeniden açıldı; buğday fiyatları geriledi.", effects: { emtia: -0.03, bist_hisse: 0.01 } },
  { region: "GIDA", text: "Rekor hasat beklentisi tahıl fiyatlarını aşağı çekti.", effects: { emtia: -0.03 } },
  { region: "GIDA", text: "Hindistan pirinç ihracatını yasakladı; Asya'da gıda fiyatları yükseldi.", effects: { emtia: 0.03 } },
  { region: "GIDA", text: "Kuş gribi salgını yumurta ve tavuk fiyatlarını artırdı.", effects: { emtia: 0.02 } },
  { region: "GELİŞEN PİYASALAR", text: "Hindistan Merkez Bankası faizi sabit tuttu; rupi geriledi.", effects: { doviz: 0.01, bist_hisse: -0.01 } },
  { region: "GELİŞEN PİYASALAR", text: "Brezilya Merkez Bankası faizi 50 baz puan artırdı.", effects: { bist_hisse: -0.01, doviz: 0.005 } },
  { region: "GELİŞEN PİYASALAR", text: "Gelişen piyasa fonlarına üst üste dördüncü hafta para girişi oldu.", effects: { bist_hisse: 0.03, doviz: -0.02 } },
  { region: "GELİŞEN PİYASALAR", text: "Güney Kore'nin çip ihracatı rekor kırdı.", effects: { abd_hisse_etf: 0.02 } },
  { region: "GELİŞEN PİYASALAR", text: "Arjantin'de enflasyon beklenenden hızlı düştü.", effects: { bist_hisse: 0.01 } },
  { region: "KÜRESEL", text: "IMF küresel büyüme tahminini aşağı yönlü revize etti.", effects: { abd_hisse_etf: -0.02, bist_hisse: -0.02, petrol: -0.02, altin: 0.01, tahvil_etf: 0.01 } },
  { region: "KÜRESEL", text: "Küresel merkez bankalarının altın alımları rekor seviyede.", effects: { altin: 0.03 } },
  { region: "KÜRESEL", text: "Konteyner taşıma ücretleri son bir yılın en düşüğüne indi.", effects: { petrol: -0.01, abd_hisse_etf: 0.01, tahvil_etf: 0.01 } },
  { region: "KÜRESEL", text: "Büyük teknoloji şirketleri yapay zekâ yatırımlarını artıracağını açıkladı.", effects: { abd_hisse_etf: 0.03, kripto: 0.01 } },
  { region: "KÜRESEL", text: "Küresel imalat endeksi daralma bölgesine geriledi.", effects: { abd_hisse_etf: -0.01, bist_hisse: -0.01, petrol: -0.02, emtia: -0.01 } },
  { region: "KÜRESEL", text: "Büyük bir kripto borsası iflas koruması istedi.", effects: { kripto: -0.04, altin: 0.005 } },
  { region: "JAPONYA", text: "Japonya'da yeni teşvik paketi açıklandı; Asya borsaları yükseldi.", effects: { abd_hisse_etf: 0.01, bist_hisse: 0.01 } },
  { region: "AVRUPA", text: "Almanya'da iş dünyası güveni beklenmedik şekilde arttı.", effects: { bist_hisse: 0.01, abd_hisse_etf: 0.01 } },
  { region: "AVRUPA", text: "Avrupa'da elektrik fiyatları rüzgâr enerjisiyle sert düştü.", effects: { petrol: -0.01, bist_hisse: 0.005 } },
  { region: "ÇİN", text: "Çin'de perakende satışlar beklentiyi aştı.", effects: { petrol: 0.01, emtia: 0.01, abd_hisse_etf: 0.01 } },
  { region: "İNGİLTERE", text: "İngiltere'de bütçe açığı büyüdü; tahvil faizleri yükseldi.", effects: { tahvil_etf: -0.01, altin: 0.01 } },
  { region: "ENERJİ", text: "ABD kaya petrolü üretimi rekor kırdı.", effects: { petrol: -0.02 } },
  { region: "GELİŞEN PİYASALAR", text: "Kredi derecelendirme kuruluşu Türkiye'nin notunu yükseltti.", effects: { bist_hisse: 0.03, doviz: -0.01 } },
  { region: "GIDA", text: "Kakao fiyatları kötü hasat nedeniyle rekor seviyede.", effects: { emtia: 0.02 } },
  { region: "GIDA", text: "Küresel gübre fiyatları geriledi; tarım maliyetleri düşüyor.", effects: { emtia: -0.02 } },
];

/** Her açıklama için gösterilecek manşet sayısı. */
export const NEWS_PER_SHOCK = 3;
/** Haberin beklenenin tersine fiyatlanma olasılığı (açıklamalardan düşük: haberler daha güvenilir gösterge). */
export const NEWS_REVERSAL_PROB = 0.1;

export interface NewsItem extends WorldHeadline {
  /** Varlık indeksine göre tur boyunca gerçekleşen toplam etki. */
  realized: number[];
  reversed: boolean;
}

/**
 * Her açıklama için farklı bölgelerden {@link NEWS_PER_SHOCK} manşet seçer ve etkilerini
 * hesaplar; bir oyunda aynı manşet iki kez çıkmaz. Dönüş dizisi `shocks` ile aynı sıradadır.
 */
export function worldNews(s: Scenario, shocks: Shock[], seed: string): NewsItem[][] {
  const rnd = mulberry32(cyrb53(`dunya:${seed}:${s.id}`));
  const pool = WORLD_NEWS.slice();
  return shocks.map(() => {
    // Fisher–Yates: tarayıcıdan bağımsız aynı sıra (multiplayer'da herkes aynı manşetleri görür)
    const order = pool.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const picked: WorldHeadline[] = [];
    // Önce farklı bölgelerden seç; havuz daralırsa bölge koşulunu bırak
    for (const sameRegionOk of [false, true]) {
      for (const h of order) {
        if (picked.length === NEWS_PER_SHOCK) break;
        if (picked.includes(h) || (!sameRegionOk && picked.some((p) => p.region === h.region))) continue;
        picked.push(h);
      }
    }
    for (const h of picked) pool.splice(pool.indexOf(h), 1);
    return picked.map((h) => {
      const strength = 0.6 + 0.8 * rnd(); // 0,6–1,4 kat
      const reversed = rnd() < NEWS_REVERSAL_PROB;
      const sign = reversed ? -0.5 : 1;
      const realized = s.assets.map((a) => {
        const base = h.effects[a.costProfile as EffectKey] ?? 0;
        const jitter = 0.75 + 0.5 * rnd(); // varlık başına ±%25
        return base * strength * sign * jitter;
      });
      return { ...h, realized, reversed };
    });
  });
}

/** Haber etkilerini {@link applyShocks} ile uygulanabilecek şoklara çevirir (açıklamayla aynı tura). */
export function newsShocks(shocks: Shock[], news: NewsItem[][]): Shock[] {
  return shocks.flatMap((sh, k) =>
    (news[k] ?? []).map((n) => ({ afterRound: sh.afterRound, eventId: "haber", text: n.text, realized: n.realized, reversed: n.reversed })),
  );
}
