/**
 * Ek kurgusal başkan açıklamaları ve bunlara ait piyasa yorumları.
 * Etkiler: tur boyunca beklenen toplam hareket (maliyet profiline göre).
 * Tümü parodidir; gerçek beyanlar değildir.
 */
import type { CommentLine, MarketEvent } from "./events";

export const EXTRA_EVENTS: MarketEvent[] = [
  /* ---------- Petrol ---------- */
  { id: "opec-tehdit", text: "OPEC petrol fiyatını düşürmezse çok ağır bedel ödeyecek!", effects: { petrol: -0.1, abd_hisse_etf: 0.02, bist_hisse: 0.02, doviz: -0.01 } },
  { id: "suudi-anlasma", text: "Suudi Arabistan'la dev bir petrol anlaşması yaptık, fiyatlar düşecek!", effects: { petrol: -0.12, abd_hisse_etf: 0.03, bist_hisse: 0.02, tahvil_etf: 0.01 } },
  { id: "hurmuz", text: "Hürmüz Boğazı'na savaş gemilerimizi gönderiyorum!", effects: { petrol: 0.15, altin: 0.05, abd_hisse_etf: -0.04, bist_hisse: -0.05, kripto: -0.03, doviz: 0.03, tahvil_etf: 0.02 } },
  { id: "rus-petrol", text: "Rus petrolünü alan herkese yaptırım uygulayacağız!", effects: { petrol: 0.1, bist_hisse: -0.04, doviz: 0.03, abd_hisse_etf: -0.02, altin: 0.03 } },
  { id: "kaz-kaz", text: "Kaz, bebeğim, kaz! Rekor petrol üreteceğiz!", effects: { petrol: -0.08, abd_hisse_etf: 0.02, tahvil_etf: 0.01 } },
  { id: "venezuela", text: "Venezuela petrolüne ambargo! Hemen!", effects: { petrol: 0.07, abd_hisse_etf: -0.01 } },
  { id: "stratejik-rezerv", text: "Stratejik petrol rezervini piyasaya açıyorum, benzin ucuzlayacak!", effects: { petrol: -0.07, abd_hisse_etf: 0.01 } },
  { id: "elektrikli-arac", text: "Elektrikli araç teşviklerini tamamen kaldırıyoruz!", effects: { petrol: 0.04, abd_hisse_etf: -0.02 } },
  { id: "avrupa-gaz", text: "Avrupa enerjisini sadece bizden alacak, başka yok!", effects: { petrol: 0.03, doviz: -0.02, abd_hisse_etf: 0.01 } },
  { id: "iklim", text: "İklim anlaşmalarından tamamen çekiliyoruz!", effects: { petrol: -0.03, abd_hisse_etf: 0.01 } },

  /* ---------- Faiz ve para ---------- */
  { id: "fed-kov", text: "Fed Başkanı'nı kovdum. Yenisi faizleri hemen indirecek!", effects: { tahvil_etf: -0.04, altin: 0.07, kripto: 0.08, abd_hisse_etf: 0.02, doviz: 0.01, petrol: 0.02 } },
  { id: "faiz-artir", text: "Enflasyonu yeneceğiz, faizleri sert artırın!", effects: { tahvil_etf: -0.05, abd_hisse_etf: -0.05, kripto: -0.1, altin: -0.04, bist_hisse: -0.03, doviz: 0.02, petrol: -0.03 } },
  { id: "zayif-dolar", text: "Dolar çok güçlü, ihracatçılarımızı öldürüyor. Doları zayıflatacağız!", effects: { doviz: -0.04, altin: 0.06, kripto: 0.07, abd_hisse_etf: 0.02, petrol: 0.04, bist_hisse: 0.03 } },
  { id: "kapanma", text: "Hükümet kapanırsa kapansın, umurumda değil!", effects: { abd_hisse_etf: -0.03, tahvil_etf: -0.02, altin: 0.04, kripto: 0.02 } },
  { id: "banka-kurtarma", text: "Batan bankaları kurtarmayacağız, başlarının çaresine baksınlar!", effects: { abd_hisse_etf: -0.06, tahvil_etf: 0.03, altin: 0.05, kripto: 0.04, bist_hisse: -0.03 } },
  { id: "altyapi", text: "2 trilyon dolarlık altyapı paketi: köprüler, yollar, her şey!", effects: { abd_hisse_etf: 0.04, petrol: 0.04, bist_hisse: 0.02, tahvil_etf: -0.03, altin: 0.01 } },
  { id: "fort-knox", text: "Fort Knox'taki altınları satıp borcu ödeyeceğiz!", effects: { altin: -0.09, tahvil_etf: 0.03, doviz: -0.01 } },

  /* ---------- Teknoloji ve kripto ---------- */
  { id: "yapay-zeka", text: "Yapay zekâya 1 trilyon dolarlık devlet yatırımı geliyor!", effects: { abd_hisse_etf: 0.08, kripto: 0.04, tahvil_etf: -0.02, petrol: 0.01 } },
  { id: "cip-vergi", text: "Yurt dışında üretilen çiplere %100 vergi!", effects: { abd_hisse_etf: -0.06, bist_hisse: -0.02, kripto: -0.03, altin: 0.02 } },
  { id: "kendi-coin", text: "Kendi kripto paramı çıkardım. Tarihin en iyi coini!", effects: { kripto: 0.08, abd_hisse_etf: -0.01 } },
  { id: "kripto-vergi", text: "Kripto kazançlarına %50 vergi geliyor!", effects: { kripto: -0.15, altin: 0.02 } },
  { id: "ilac", text: "İlaç fiyatlarını %80 düşürüyorum!", effects: { abd_hisse_etf: -0.03, tahvil_etf: 0.01 } },

  /* ---------- Türkiye ---------- */
  { id: "turkiye-f35", text: "Türkiye'ye F-35 satışını yeniden açıyoruz!", effects: { bist_hisse: 0.06, doviz: -0.02 } },
  { id: "turkiye-yaptirim", text: "Türkiye'ye ağır yaptırımlar geliyor!", effects: { bist_hisse: -0.1, doviz: 0.07, altin: 0.03 } },

  /* ---------- Jeopolitik ve ticaret ---------- */
  { id: "nato", text: "NATO'dan çekilmeyi ciddi ciddi düşünüyoruz!", effects: { bist_hisse: -0.05, abd_hisse_etf: -0.03, altin: 0.05, doviz: 0.03, tahvil_etf: 0.02, petrol: 0.02 } },
  { id: "rusya-ukrayna", text: "Rusya ile Ukrayna'yı barıştırdım, savaş bitti!", effects: { petrol: -0.08, abd_hisse_etf: 0.03, bist_hisse: 0.05, altin: -0.04, doviz: -0.02 } },
  { id: "ortadogu-baris", text: "Orta Doğu'da tarihi barış! Kimse inanamıyor!", effects: { petrol: -0.07, altin: -0.03, bist_hisse: 0.04, abd_hisse_etf: 0.02 } },
  { id: "meksika", text: "Meksika'ya %25 vergi, sınırı kapatıyoruz!", effects: { abd_hisse_etf: -0.03, petrol: 0.02, altin: 0.02, doviz: 0.01 } },
  { id: "kanada", text: "Kanada 51. eyaletimiz olacak, petrolü de bizim!", effects: { petrol: -0.03, abd_hisse_etf: -0.01, altin: 0.02 } },
  { id: "cin-soya", text: "Çin soya fasulyesi almazsa çok kötü şeyler olacak!", effects: { abd_hisse_etf: -0.02, bist_hisse: -0.01, altin: 0.01, kripto: -0.02, petrol: -0.02 } },

  /* ---------- 16 turluk oyunlar için ek açıklamalar ---------- */
  { id: "tarim-ihracat", text: "Amerikan çiftçisi dünyayı doyuracak! Tarım ihracatı patlayacak!", effects: { emtia: -0.05, abd_hisse_etf: 0.02 } },
  { id: "kuraklik-yardim", text: "Kuraklık bölgelerine acil yardım! Hasat bu yıl çok kötü!", effects: { emtia: 0.07, abd_hisse_etf: -0.01 } },
  { id: "japonya-yen", text: "Japonya yenini kasıtlı olarak zayıflatıyor, buna son vereceğiz!", effects: { doviz: -0.02, abd_hisse_etf: -0.02, altin: 0.03 } },
  { id: "hindistan-anlasma", text: "Hindistan'la muhteşem bir ticaret anlaşması imzaladık!", effects: { abd_hisse_etf: 0.03, bist_hisse: 0.02, emtia: 0.02, petrol: 0.02 } },
  { id: "kripto-strateji", text: "Bütün federal kurumlar Bitcoin tutacak!", effects: { kripto: 0.15, altin: -0.02 } },
  { id: "bankalar-serbest", text: "Bankalar üzerindeki tüm kuralları kaldırıyoruz!", effects: { abd_hisse_etf: 0.05, tahvil_etf: -0.02, kripto: 0.03 } },
  { id: "borc-tavani", text: "Borç tavanı mı? Hiç umurumda değil, bırakın patlasın!", effects: { tahvil_etf: -0.06, abd_hisse_etf: -0.04, altin: 0.07, kripto: 0.05, doviz: 0.02 } },
  { id: "turkiye-ziyaret", text: "Yakında Türkiye'ye gidiyorum, harika bir ortak!", effects: { bist_hisse: 0.06, doviz: -0.02 } },
  { id: "celik-vergi-kaldir", text: "Çelik ve alüminyum vergilerini kaldırıyorum, herkes kazansın!", effects: { bist_hisse: 0.05, abd_hisse_etf: 0.02, doviz: -0.01 } },
  { id: "petrol-sondaj", text: "Alaska'da yeni petrol sahaları açıyoruz, her yerde sondaj!", effects: { petrol: -0.06, abd_hisse_etf: 0.01 } },
  { id: "gida-enflasyon", text: "Market fiyatlarını düşüreceğim! Gıda ithalatına vergi yok!", effects: { emtia: -0.06, abd_hisse_etf: 0.01 } },
  { id: "uzay", text: "Mars'a bayrak dikeceğiz! Uzay şirketlerine dev destek!", effects: { abd_hisse_etf: 0.04, tahvil_etf: -0.01 } },
  { id: "tiktok", text: "Sosyal medya şirketlerine savaş açıyorum!", effects: { abd_hisse_etf: -0.05, kripto: -0.02 } },
  { id: "dolar-rezerv", text: "Dolar dışında para kullanan ülkelere %100 vergi!", effects: { doviz: 0.03, altin: 0.04, kripto: -0.03, bist_hisse: -0.03 } },

  /* ---------- Gece paylaşımları ve sessiz günler ---------- */
  { id: "gece-tweet", text: "(Gece 03.12) Piyasalar çok yükseldi... belki biraz fazla yükseldi.", effects: { abd_hisse_etf: -0.04, kripto: -0.05, bist_hisse: -0.02, altin: 0.02 } },
  { id: "rekor-tweet", text: "Borsa rekor üstüne rekor kırıyor! Tarihin en iyi ekonomisi!", effects: { abd_hisse_etf: 0.03, kripto: 0.03, bist_hisse: 0.01 } },
  { id: "gronland", text: "Grönland'ı satın alıyoruz! Çok güzel bir gayrimenkul.", effects: { abd_hisse_etf: -0.01, altin: 0.01 } },
  { id: "tatil", text: "Bu hafta tatildeyim, kimse beni aramasın.", effects: {} },
  { id: "mektup", text: "Dünya liderlerine çok güzel bir mektup yazdım. Çok güzel.", effects: {} },
];

export const EXTRA_COMMENTARY: Record<string, CommentLine[]> = {
  "opec-tehdit": [
    { key: "petrol", dir: -1, text: "OPEC baskı altında üretimi artırabilir; petrolde geri çekilme bekliyoruz." },
    { key: "abd_hisse_etf", dir: 1, text: "Ucuz enerji şirket maliyetlerini düşürür; hisseler için olumlu." },
  ],
  "suudi-anlasma": [
    { key: "petrol", dir: -1, text: "Arz artışı varil fiyatını aşağı çeker; petrol üreticileri için kötü haber." },
    { key: "bist_hisse", dir: 1, text: "Türkiye enerji ithalatçısı; ucuz petrol cari açığı rahatlatır, BIST'e olumlu." },
  ],
  hurmuz: [
    { key: "petrol", dir: 1, text: "Dünya petrolünün beşte biri bu boğazdan geçer; arz korkusu fiyatı uçurur." },
    { key: "altin", dir: 1, text: "Askeri gerilim güvenli liman talebini artırır; altın kazanır." },
    { key: "bist_hisse", dir: -1, text: "Enerji faturası kabarır, risk iştahı düşer; BIST zorlanabilir." },
  ],
  "rus-petrol": [
    { key: "petrol", dir: 1, text: "Piyasadan Rus varilleri çekilirse arz daralır; petrol yükselir." },
    { key: "bist_hisse", dir: -1, text: "Rus petrolü alan ülkeler arasında Türkiye de var; yaptırım riski BIST'i baskılar." },
    { key: "doviz", dir: 1, text: "Yaptırım belirsizliği TL üzerinde baskı yaratabilir." },
  ],
  "kaz-kaz": [
    { key: "petrol", dir: -1, text: "ABD üretimi rekor kırarsa küresel arz bollaşır; petrol düşer." },
    { key: "abd_hisse_etf", dir: 1, text: "Enerji maliyeti düşerse tüketici harcaması artar; hisseler için olumlu." },
  ],
  venezuela: [
    { key: "petrol", dir: 1, text: "Ağır ham petrol arzı azalır; rafineriler alternatif arar, fiyat yükselir." },
  ],
  "stratejik-rezerv": [
    { key: "petrol", dir: -1, text: "Rezervden gelen arz kısa vadede fiyatları bastırır." },
    { key: "abd_hisse_etf", dir: 1, text: "Ucuz benzin tüketiciyi rahatlatır; perakende hisselerine olumlu." },
  ],
  "elektrikli-arac": [
    { key: "petrol", dir: 1, text: "İçten yanmalı motorlar daha uzun yaşar; uzun vadeli petrol talebi artar." },
    { key: "abd_hisse_etf", dir: -1, text: "Elektrikli araç üreticileri teşvik kaybıyla değer kaybedebilir." },
  ],
  "avrupa-gaz": [
    { key: "petrol", dir: 1, text: "Enerji ticaretinde ABD'ye yönelim fiyatları yukarı itebilir." },
    { key: "doviz", dir: -1, text: "Avrupa ekonomisine yük biner; euro zayıflayabilir." },
  ],
  iklim: [
    { key: "petrol", dir: -1, text: "Üretim kısıtları gevşerse arz artar; petrolde hafif düşüş bekliyoruz." },
  ],
  "fed-kov": [
    { key: "altin", dir: 1, text: "Merkez bankası bağımsızlığı sorgulanırsa altın en büyük sığınaktır." },
    { key: "tahvil_etf", dir: -1, text: "Enflasyon beklentisi yükselir; uzun vadeli tahviller değer kaybeder." },
    { key: "kripto", dir: 1, text: "Fiat paraya güven sarsılırsa kripto talebi artar." },
  ],
  "faiz-artir": [
    { key: "kripto", dir: -1, text: "Sıkı para politikası en çok riskli varlıkları vurur; kripto ilk satılır." },
    { key: "tahvil_etf", dir: -1, text: "Faiz yükselirse mevcut tahvillerin fiyatı düşer." },
    { key: "abd_hisse_etf", dir: -1, text: "Yüksek faiz değerlemeleri baskılar; özellikle teknoloji hisseleri." },
  ],
  "zayif-dolar": [
    { key: "altin", dir: 1, text: "Zayıf dolar dolar bazlı altını yukarı taşır." },
    { key: "kripto", dir: 1, text: "Dolardan kaçış kriptoya alım getirebilir." },
    { key: "petrol", dir: 1, text: "Dolar zayıflarsa dolarla fiyatlanan petrol pahalanır." },
  ],
  kapanma: [
    { key: "abd_hisse_etf", dir: -1, text: "Kapanma ekonomik veriyi ve harcamayı geciktirir; hisseler gerileyebilir." },
    { key: "altin", dir: 1, text: "Siyasi belirsizlik altına talep getirir." },
  ],
  "banka-kurtarma": [
    { key: "abd_hisse_etf", dir: -1, text: "Kurtarma yoksa bulaşma riski artar; banka hisselerinde panik olabilir." },
    { key: "altin", dir: 1, text: "Bankacılık stresi dönemlerinde altın klasik sığınaktır." },
    { key: "kripto", dir: 1, text: "Bankalara güven azalırsa 'banka dışı para' anlatısı güçlenir." },
  ],
  altyapi: [
    { key: "abd_hisse_etf", dir: 1, text: "İnşaat ve sanayi şirketleri büyük siparişler alır." },
    { key: "petrol", dir: 1, text: "İnşaat ve taşımacılık enerji talebini artırır." },
    { key: "tahvil_etf", dir: -1, text: "Paket borçla finanse edilirse tahvil arzı artar, fiyatlar düşer." },
  ],
  "fort-knox": [
    { key: "altin", dir: -1, text: "Dünyanın en büyük altın stoğunun satışı fiyatı sert baskılar." },
    { key: "tahvil_etf", dir: 1, text: "Borç azalırsa tahvillere güven artar." },
  ],
  "yapay-zeka": [
    { key: "abd_hisse_etf", dir: 1, text: "Yapay zekâ yatırımları çip ve bulut şirketlerinin gelirini katlar." },
    { key: "kripto", dir: 1, text: "Teknoloji iyimserliği riskli varlıklara da yansır." },
  ],
  "cip-vergi": [
    { key: "abd_hisse_etf", dir: -1, text: "Çip maliyetleri artar; teknoloji şirketlerinin marjları daralır." },
    { key: "altin", dir: 1, text: "Ticaret gerilimi güvenli limana talebi artırır." },
  ],
  "kendi-coin": [
    { key: "kripto", dir: 1, text: "Başkanlık ilgisi kriptoya yeni para çekebilir; kısa vadede heves rallisi." },
  ],
  "kripto-vergi": [
    { key: "kripto", dir: -1, text: "Vergi yükü yatırımcıyı kaçırır; kriptoda sert satış bekliyoruz." },
  ],
  ilac: [
    { key: "abd_hisse_etf", dir: -1, text: "İlaç şirketlerinin kârı eriyecek; sağlık hisseleri endeksi aşağı çeker." },
  ],
  "turkiye-f35": [
    { key: "bist_hisse", dir: 1, text: "Savunma iş birliği ilişkileri yumuşatır; BIST'e yabancı ilgisi artabilir." },
    { key: "doviz", dir: -1, text: "Risk primi düşerse TL değer kazanabilir." },
  ],
  "turkiye-yaptirim": [
    { key: "bist_hisse", dir: -1, text: "Yaptırım riski yabancı çıkışını hızlandırır; BIST sert düşebilir." },
    { key: "doviz", dir: 1, text: "TL üzerindeki baskı artar; döviz yükselir." },
    { key: "altin", dir: 1, text: "Yerli yatırımcı belirsizlikte altına yönelir." },
  ],
  nato: [
    { key: "altin", dir: 1, text: "Güvenlik mimarisinin sarsılması altını destekler." },
    { key: "bist_hisse", dir: -1, text: "Türkiye NATO üyesi; jeopolitik belirsizlik BIST'i baskılar." },
  ],
  "rusya-ukrayna": [
    { key: "petrol", dir: -1, text: "Savaş primi fiyatlardan çıkar; petrolde düşüş bekliyoruz." },
    { key: "bist_hisse", dir: 1, text: "Bölgesel barış Türkiye için ticaret ve turizm fırsatı demek." },
    { key: "altin", dir: -1, text: "Risk iştahı artarsa güvenli limandan çıkış olur." },
  ],
  "ortadogu-baris": [
    { key: "petrol", dir: -1, text: "Bölgesel arz riski azalır; petrolde jeopolitik prim erir." },
    { key: "bist_hisse", dir: 1, text: "Bölgede istikrar Türk şirketlerine yeni pazarlar açar." },
  ],
  meksika: [
    { key: "abd_hisse_etf", dir: -1, text: "Otomotiv ve tarım tedarik zinciri zarar görür." },
    { key: "petrol", dir: 1, text: "Meksika ABD'ye petrol satıyor; ticaret aksarsa arz daralır." },
  ],
  kanada: [
    { key: "altin", dir: 1, text: "Müttefiklerle gerilim belirsizlik yaratır; altın hafif destek bulur." },
  ],
  "cin-soya": [
    { key: "abd_hisse_etf", dir: -1, text: "Tarım ihracatı aksarsa ticaret gerilimi yeniden alevlenir." },
    { key: "petrol", dir: -1, text: "Ticaret savaşı küresel büyüme ve enerji talebi için olumsuz." },
  ],
  "gece-tweet": [
    { key: "abd_hisse_etf", dir: -1, text: "Başkan bile yükselişi fazla bulduysa kâr satışı gelebilir." },
    { key: "kripto", dir: -1, text: "Kaldıraçlı kripto pozisyonları bu tür sözlerle hızla kapanır." },
  ],
  "rekor-tweet": [
    { key: "abd_hisse_etf", dir: 1, text: "Momentum devam ediyor; yeni zirveler görebiliriz." },
  ],
  gronland: [
    { text: "Piyasa bunu ciddiye almayacaktır; esas gündem başka." },
    { text: "Haber akışı gürültülü ama fiyatlara etkisi sınırlı olur." },
  ],
  tatil: [
    { text: "Başkan sessiz kaldığında piyasalar kendi verilerine odaklanır." },
    { text: "Haber akışı azalınca oynaklık genellikle düşer." },
  ],
  mektup: [
    { text: "Mektubun içeriği bilinmeden fiyatlamak zor; temkinli olmakta fayda var." },
    { text: "Diplomatik nezaket, piyasa açısından nötr bir gelişme." },
  ],
};
