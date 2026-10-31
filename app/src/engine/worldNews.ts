/**
 * Kurgusal dünya ekonomi gündemi: açıklama ekranında Başkan'ın sözlerinin yanında
 * gösterilen arka plan manşetleri. Haberler tamamen kurgudur, gerçek bir tarihe ait
 * değildir ve fiyatlara etki etmez (fiyatları yalnızca tarihsel veri + açıklama şoku belirler).
 * Seçim tohumdan deterministiktir: aynı oyunu oynayan herkes aynı manşetleri görür.
 */
import { cyrb53, mulberry32 } from "./rng";
import type { Scenario } from "./types";
import type { Shock } from "./events";

export type NewsRegion = "JAPONYA" | "AVRUPA" | "ÇİN" | "İNGİLTERE" | "ENERJİ" | "GELİŞEN PİYASALAR" | "KÜRESEL";

export interface WorldHeadline {
  region: NewsRegion;
  text: string;
}

export const WORLD_NEWS: WorldHeadline[] = [
  { region: "JAPONYA", text: "Japonya Merkez Bankası politika faizini 25 baz puan artırdı; yen değer kazandı." },
  { region: "JAPONYA", text: "Japonya Merkez Bankası faizi sabit tuttu, tahvil alımlarını azaltma sinyali verdi." },
  { region: "JAPONYA", text: "Japonya'da enflasyon beklentiyi aştı; yeni faiz artışı konuşuluyor." },
  { region: "JAPONYA", text: "Güçlü yen nedeniyle Japon ihracatçılar kâr tahminlerini düşürdü." },
  { region: "JAPONYA", text: "Japonya'da 10 yıllık tahvil faizi yılın zirvesine çıktı." },
  { region: "JAPONYA", text: "Tokyo borsasında teknoloji hisseleri sert satış gördü." },
  { region: "AVRUPA", text: "Avrupa Merkez Bankası faizi 25 baz puan indirdi." },
  { region: "AVRUPA", text: "Avrupa Merkez Bankası faizi sabit tuttu, indirim için acele etmeyeceğini belirtti." },
  { region: "AVRUPA", text: "Euro Bölgesi'nde enflasyon beklentinin altında kaldı." },
  { region: "AVRUPA", text: "Almanya'da sanayi üretimi üst üste üçüncü ay geriledi." },
  { region: "AVRUPA", text: "Avrupa Birliği büyük bir ortak savunma harcaması paketini onayladı." },
  { region: "AVRUPA", text: "AB, Çin'den gelen elektrikli araçlara ek gümrük vergisi getirdi." },
  { region: "AVRUPA", text: "Soğuk hava uyarısıyla Avrupa'da doğalgaz fiyatları yükseldi." },
  { region: "AVRUPA", text: "Fransa'da bütçe krizi büyüdü; Fransız tahvil faizleri yükseldi." },
  { region: "AVRUPA", text: "AB ile Mercosur arasındaki ticaret anlaşması onaylandı." },
  { region: "ÇİN", text: "Çin Merkez Bankası zorunlu karşılık oranını düşürdü." },
  { region: "ÇİN", text: "Çin'de büyüme beklentinin altında kaldı; emtia fiyatları geriledi." },
  { region: "ÇİN", text: "Pekin, emlak sektörü için yeni bir destek paketi açıkladı." },
  { region: "ÇİN", text: "Çin'in ihracatı beklenmedik biçimde arttı." },
  { region: "ÇİN", text: "Çin'de büyük bir emlak şirketi tahvil ödemesini kaçırdı." },
  { region: "ÇİN", text: "Çin Merkez Bankası altın rezervlerini artırmaya devam etti." },
  { region: "ÇİN", text: "Çin'de tüketici fiyatları yeniden eksiye döndü." },
  { region: "ÇİN", text: "Çin, altyapı yatırımları için ek bütçe onayladı." },
  { region: "İNGİLTERE", text: "İngiltere Merkez Bankası faizi sürpriz biçimde indirdi." },
  { region: "İNGİLTERE", text: "İngiltere'de enflasyon yeniden yükseldi; sterlin güçlendi." },
  { region: "ENERJİ", text: "OPEC+ üretim kesintisini üç ay daha uzattı." },
  { region: "ENERJİ", text: "OPEC+ üretimi artırma kararı aldı; petrol fiyatları geriledi." },
  { region: "ENERJİ", text: "ABD'de ham petrol stokları beklenenden fazla düştü." },
  { region: "ENERJİ", text: "Kızıldeniz'de gemi saldırıları navlun ve sigorta maliyetlerini artırdı." },
  { region: "GELİŞEN PİYASALAR", text: "Hindistan Merkez Bankası faizi sabit tuttu; rupi geriledi." },
  { region: "GELİŞEN PİYASALAR", text: "Brezilya Merkez Bankası faizi 50 baz puan artırdı." },
  { region: "GELİŞEN PİYASALAR", text: "Gelişen piyasa fonlarına üst üste dördüncü hafta para girişi oldu." },
  { region: "GELİŞEN PİYASALAR", text: "Güney Kore'nin çip ihracatı rekor kırdı." },
  { region: "GELİŞEN PİYASALAR", text: "Arjantin'de enflasyon beklenenden hızlı düştü." },
  { region: "KÜRESEL", text: "IMF küresel büyüme tahminini aşağı yönlü revize etti." },
  { region: "KÜRESEL", text: "Küresel merkez bankalarının altın alımları rekor seviyede." },
  { region: "KÜRESEL", text: "Konteyner taşıma ücretleri son bir yılın en düşüğüne indi." },
  { region: "KÜRESEL", text: "Büyük teknoloji şirketleri yapay zekâ yatırımlarını artıracağını açıkladı." },
];

/** Her açıklama için gösterilecek manşet sayısı. */
export const NEWS_PER_SHOCK = 3;

/**
 * Her açıklama için farklı bölgelerden {@link NEWS_PER_SHOCK} manşet seçer; bir oyunda
 * aynı manşet iki kez çıkmaz. Dönüş dizisi `shocks` ile aynı sıradadır.
 */
export function worldNews(s: Scenario, shocks: Shock[], seed: string): WorldHeadline[][] {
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
    return picked;
  });
}
