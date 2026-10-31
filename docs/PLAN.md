# Kör Portföy — Uygulama Planı (taslak, onay bekliyor)

Durum: 31.10.2026. Henüz kod yazılmadı. Bu belgedeki ⚠️ işaretli maddeler doğrulanmamış veya senin kararını bekliyor.

---

## 1. Klasör yapısı

```
kor-portfoy/
├─ pipeline/                      # Python ≥3.11, çevrimdışı veri hazırlama
│  ├─ config/
│  │  ├─ universe.yaml            # varlık evreni: id, sınıf, maliyet profili, para birimi, kaynak + sembol
│  │  ├─ sources.yaml             # hangi kaynak adaptörü aktif (yfinance / evds / coinmetrics / csv ...)
│  │  ├─ scenarios.yaml           # havuz büyüklüğü, pencere uzunlukları, kriz eşikleri, ffill limiti
│  │  └─ famous_periods.yaml      # "kolay tanınır" dönem listesi (elle bakımlı)
│  ├─ kp_pipeline/
│  │  ├─ sources/
│  │  │  ├─ base.py               # DataSource protokolü: fetch(symbol, start, end) -> DataFrame[date, close]
│  │  │  ├─ evds.py               # TCMB EVDS (kur, faiz)
│  │  │  ├─ yfinance_src.py       # sadece kişisel prototip için
│  │  │  ├─ coinmetrics.py        # kripto referans fiyatı
│  │  │  └─ csv_manual.py         # elle indirilen / lisanslı CSV'ler için genel adaptör
│  │  ├─ fetch.py                 # kaynaklardan çek → raw/ altına önbellekle (parquet/csv)
│  │  ├─ calendar.py              # ortak hafta içi takvime hizalama, ffill, kalite bayrakları
│  │  ├─ fx.py                    # para birimi bilgisi + kur serisi
│  │  ├─ generate.py              # senaryo havuzu üretimi (sabit seed)
│  │  ├─ classify.py              # kriz/sakin etiketi, "kolay tanınır" bayrağı
│  │  └─ export.py                # app/src/data/scenarios.json + şema doğrulaması
│  ├─ raw/                        # (gitignore) ham indirmeler
│  ├─ tests/                      # pytest: takvim hizalama, kur çevrimi, seçim kuralları
│  └─ requirements.txt
├─ app/                           # React + Vite + TypeScript
│  ├─ src/
│  │  ├─ engine/                  # SAF TS, React/DOM bağımlılığı yok
│  │  │  ├─ types.ts
│  │  │  ├─ rng.ts                # deterministik hash + PRNG (cyrb53 + mulberry32)
│  │  │  ├─ daily.ts              # tarih → senaryo seçimi
│  │  │  ├─ portfolio.ts          # emir üretimi, komisyon, slippage, değerleme, nakit faizi
│  │  │  ├─ game.ts               # durum makinesi: başlat → dağıt → turu ilerlet → bitir
│  │  │  ├─ benchmark.ts
│  │  │  ├─ score.ts              # skor — tek modül, saf fonksiyonlar
│  │  │  ├─ share.ts              # paylaşım metni
│  │  │  └─ __tests__/            # Vitest
│  │  ├─ config/costs.json        # sınıf/profil bazlı komisyon + slippage, skor parametreleri
│  │  ├─ data/scenarios.json      # pipeline çıktısı (gömülü)
│  │  ├─ storage/local.ts         # localStorage sarmalayıcı, her erişim try/catch
│  │  ├─ ui/                      # ekranlar ve bileşenler
│  │  └─ main.tsx
│  ├─ vitest.config.ts
│  └─ package.json
└─ docs/
   ├─ PLAN.md
   └─ DATA_SOURCES.md             # kaynak, lisans, son kontrol tarihi, atıf metni
```

Sınır: `engine/` hiçbir şey import etmez (`config/costs.json` ve tipler hariç); UI motoru yalnızca `game.ts`'in dışa açtığı fonksiyonlarla kullanır.

---

## 2. Senaryo JSON şeması

Tek dosya, sürümlü. Seviye (fiyat düzeyi, kur düzeyi, faiz düzeyi) içeren hiçbir şey oyun gövdesinde yok; hepsi `reveal` bloğunda.

```jsonc
{
  "schemaVersion": 1,
  "dataVersion": "2026-11-05",            // pipeline çalıştırma tarihi
  "scenarios": [
    {
      "id": "S-0042",
      "historyDays": 90,                  // geçmiş grafik
      "playDays": 30,                     // 6 tur × 5 gün
      // dizi uzunluğu = historyDays + playDays = 120; t0 = indeks 89 (ilk karar günü)
      "assets": [
        {
          "slot": "A",
          "costProfile": "bist_hisse",    // komisyon/slippage anahtarı (sınıfı ele vermemesi için UI'da gösterilmez)
          "currency": "TRY",              // TRY | USD
          "close": [ /* 120 sayı, yerel para biriminde, close[89] = 100 */ ],
          "filled": [ /* ffill yapılan indeksler */ ]
        }
        // B, C, D
      ],
      "fx": {
        "USDTRY": [ /* 120 sayı, fx[89] = 100 — yalnızca oran olarak kullanılır */ ]
      },
      "cashGrowth": [ /* 30 sayı: oyun günü i-1 → i nakit büyüme çarpanı, ör. 1.00131 */ ],
      "meta": {
        "regime": "kriz",                 // kriz | sakin | karışık
        "easyToRecognize": false,
        "flags": ["bist_holiday_fill"]
      },
      "reveal": {
        "startDate": "2018-03-12",        // geçmiş penceresinin ilk günü
        "playStartDate": "2018-07-16",
        "endDate": "2018-08-24",
        "assets": [
          { "slot": "A", "assetClass": "hisse", "name": "BIST 100", "symbol": "XU100", "source": "..." }
        ],
        "fxLevels": { "start": 4.5, "end": 6.1 },  // ham kur, sadece açıklama ekranında
        "cashRateAnnual": { "start": 0.1775, "end": 0.1775 },
        "note": "...",                    // dönem notu (bkz. ⚠️ Soru 6)
        "noteReviewed": false
      }
    }
  ]
}
```

TL çevrimi motor içinde: USD varlık için `TL_t = close_t × fx_t / 100`. Normalize serilerde sabit çarpan getiriyi değiştirmediği için kur düzeyi hiç gerekmez, dolayısıyla kur serisi veri setinde dönemi ele vermeden durur.

Bilinen sızıntılar (MVP'de kabul ediyorum, sen karar ver):
- JSON istemci paketinde; geliştirici araçlarıyla bakan `reveal`'ı görür. Wordle'da da böyle. İstersen `reveal` bloğunu basit bir XOR/base64 ile gizlerim (güvenlik değil, sadece göz önünden kaldırma).
- Nakit getirisi dönemi ele verebilir (ör. günlük %0,19 → yüksek faiz dönemi). Seçenek: nakit getirisi oyun sırasında gösterilir ama yıllık oran olarak yazılmaz.

Günün senaryosu: Europe/Istanbul tarihine göre gün numarası `d` → havuzun sabit seed'le bir kez karıştırılmış permütasyonu `perm[d mod N]`. Böylece N gün boyunca tekrar yok ve herkes aynı senaryoyu görür.

---

## 3. Oyun motoru kuralları (özet)

- Başlangıç: 100.000 TL nakit. Oyuncu ağırlıkları tam sayı yüzde olarak girer; A+B+C+D ≤ 100, kalan nakit.
- Karar her zaman gösterilen son günün kapanışında uygulanır (ileriye bakma yok).
- Emir: hedef ağırlık → hedef TL tutarı → fark kadar al/sat. Önce satışlar, sonra alışlar. Uygulama fiyatı `close × (1 ± slippage)`, komisyon = oran × işlem tutarı. Nakit yetmezse alışlar orantılı küçültülür. Açığa satış ve kaldıraç yok (ağırlık ≥ 0, nakit ≥ 0).
- Küçük farklar için işlem eşiği (ör. hedeften sapma < %0,5 ise işlem yapma) gereksiz komisyonu önler (parametre).
- Nakit her oyun gününde `cashGrowth[i]` ile büyür. Pipeline bunu gerçek takvim gün sayısıyla (hafta sonu dahil, ACT/365) hesaplar, motor tarih bilmez.
- Benchmark: t0'da %25 × 4 varlık, aynı alım maliyetleriyle, sonra hiç dokunulmaz, nakit yok.
- Her şey saf fonksiyon: `applyAllocation(state, weights, scenario, costs) → state`, `advanceRound(state, scenario) → state`. Rastgelelik yok, aynı girdi her zaman aynı çıktı.

---

## 4. Skor formülü önerisi ⚠️ onayın gerekli

Oyun günleri t = 1..30 için portföy değeri V_t (V_0 = başlangıç maliyetleri düşülmeden 100.000 TL; ilk alım maliyetleri böylece skora girer).

1. Günlük getiri: `r_t = V_t / V_{t-1} − 1`
2. **Nakde göre fazla getiri:** `e_t = r_t − c_t`, burada `c_t = cashGrowth[t] − 1`.
   Bu adım TL'nin yüksek nominal faiz/enflasyon kaymasını siler: her şeyin TL'de yükseldiği bir dönemde sadece nakitten iyisi ödüllenir.
3. **Sharpe benzeri oran (dönemlik, yıllıklandırılmamış):**
   `S = √N · ortalama(e) / max(std(e), σ_min)`, N = 30, σ_min = %0,20 günlük.
   σ_min tamamen nakit veya çok düşük oynaklıkta sıfıra bölmeyi ve patlamayı engeller. Tamamen nakit → S = 0.
4. **Maksimum drawdown:** `MDD = max_t (1 − V_t / max_{s≤t} V_s)`, 0..1.
5. **Risk ayarlı kalite:** `Q = S − κ · MDD`, κ = 5 (yani %10 drawdown ≈ 0,5 Sharpe birimi ceza).
6. Aynısı benchmark için hesaplanır: `Q_b`.
7. **Gösterilen skor:** `Skor = round(100 + 25 · (Q_p − Q_b))`, [0, 250] aralığına kırpılır. (İlk öneri 50'ydi; deneme oyununda fazla sert bulunduğu için 25'e indirildi.)
   100 = benchmark kadar iyi. Oyuncu benchmark'ı birebir kopyalarsa tam 100 alır. Genel boğa piyasası Q_b'yi de yükselttiği için skoru şişirmez.
8. **Bonus (ayrı satır):** sınıf tahmini, doğru başına +5 (en fazla +20). Risk skoruna karışmaz, toplamda ayrı gösterilir.

Bilgi amaçlı (skora girmez): toplam TL getirisi, benchmark getirisi, toplam ödenen komisyon.

Neden bu yapı:
- Ham getiri yerine nakde göre fazla getiri → TL enflasyonu nötrlenir.
- Benchmark'a göre fark → piyasanın genel yönü nötrlenir.
- 30 gözlem az; Sharpe gürültülü olacak ama herkes aynı senaryoyu oynadığı için karşılaştırma adil.

Alternatif (istersen): Information Ratio, `ortalama(r_p − r_b) / std(r_p − r_b)`. Dezavantajı: benchmark'a yakın oynayan için payda ~0 olduğundan σ_min'e çok duyarlı ve drawdown cezasını ayrıca eklemek gerekir. Bu yüzden ilk öneri yukarıdaki.

Parametreler (σ_min, κ, 50 ölçeği, kırpma, bonus) `config/costs.json` içinde.

Planlanan birim testleri: benchmark kopyası → 100; tamamen nakit → Q = 0; ölçek bağımsızlığı (başlangıç 100k ya da 1M aynı skor); getiri artınca skor azalmaz; MDD elle hesaplanmış örneklerle; NaN/Infinity üretmeme; determinizm.

---

## 5. Varlık sınıfları ve maliyet profilleri

Tahmin bonusu için 5 sınıf: **hisse, altın, tahvil, kripto, döviz**. Senaryo bunlardan 4'ünü, her birinden 1 varlıkla seçer. BIST ve ABD hisseleri aynı "hisse" sınıfında; maliyet profilleri ayrı.

| Maliyet profili | Komisyon | Slippage | Not |
|---|---|---|---|
| bist_hisse | ⚠️ | ⚠️ | |
| abd_hisse_etf | ⚠️ | ⚠️ | |
| altin | ⚠️ | ⚠️ | gram altında alış-satış makası genişliği |
| tahvil_etf | ⚠️ | ⚠️ | |
| kripto | ⚠️ | ⚠️ | |
| doviz | ⚠️ | ⚠️ | banka kur makası |

Bunlar oyun parametresi; gerçek piyasa oranı diye bir şey uydurmak istemiyorum. Öneri olarak koyabileceğim yuvarlak değerler: hisse/ETF %0,10 + %0,05, altın %0,50 + %0,10, döviz %0,50 + %0,05, kripto %0,10 + %0,10. Onaylarsan bunlarla başlarım, istersen sen değiştirirsin.

---

## 6. Veri kaynakları ve kullanım koşulları

Aşağıda "Doğrulandı" sadece benim okuduğum resmi metin için kullanılıyor. Diğerleri ikincil kaynaklara dayanıyor veya bulunamadı.

| Seri | Önerilen kaynak | Koşullar | Kişisel prototip | Yayınlanan ürün |
|---|---|---|---|---|
| USDTRY, EURTRY, GBPTRY | **TCMB EVDS** | **Doğrulandı** (EVDS Kullanım Şartları, Ekim 2026): veriler kaynak gösterilerek üçüncü kişilerce kullanılabilir ve yayımlanabilir; bir ürüne konulursa kullanıcıya ek ücret olarak yansıtılamaz. Dış kaynaklı seriler o kuruluşun sorumluluğunda. API anahtarı gerekli. | ✅ | ✅ atıfla, ücretsiz kaldıkça |
| Nakit faizi (TL kısa vade) | **TCMB EVDS**: politika faizi veya ağırlıklı ortalama fonlama maliyeti ⚠️ | Aynı EVDS koşulları. Seri kodlarını API anahtarıyla doğrulayacağım, ezberden yazmayacağım. | ✅ | ✅ |
| BIST 100, BIST 30 hisseleri | yfinance (`XU100.IS`, `THYAO.IS` …) | Yahoo koşulları kişisel, devredilemez lisans veriyor; yfinance resmi olmayan bir araç. **Borsa İstanbul**: verilerini dağıtmak için Dağıtıcı/Alt Dağıtıcı lisansı gerekiyor; 2014 duyurusuna göre gün sonu ve gecikmeli veri de lisansa ve ücrete tabi (güncelliği teyit edilmedi). | ✅ yalnız kişisel | ❌ BIST lisansı gerekir |
| ABD hisseleri + endeks ETF (SPY, QQQ …) | yfinance; alternatif Tiingo | Yahoo: yukarıdaki gibi. Tiingo: ikincil kaynaklara göre ücretsiz plan kişisel/dahili kullanım; yeniden dağıtım için ticari/kurumsal anlaşma. Resmi metni bulamadım. | ✅ | ❌ ücretli lisans |
| Altın (ons, USD) | yfinance `GC=F` (vadeli) ⚠️ | Yahoo koşulları. Spot değil, COMEX vadeli; vade geçişlerinde küçük sıçramalar olabilir. FRED'de LBMA serisi artık yok. EVDS'de altın fiyatı serisi olup olmadığını API anahtarıyla kontrol edeceğim. | ✅ | ❌ |
| Gram altın (TL) | ons × USDTRY / 31,1035 türetilir | TL bazında ons altınla neredeyse **aynı seri** olur. Kapalıçarşı/yerel piyasa primi ancak ayrı bir yerel kaynakla yakalanır. | ✅ | kaynağa bağlı |
| Tahvil | Bkz. bölüm 7 | | | |
| BTC, ETH | **Coin Metrics Community API** (günlük referans fiyat, USD) | Anahtarsız, hız limitli. Lisans: Coin Metrics "Creative Commons" diyor; CC BY-NC 4.0 olduğunu bir üçüncü taraf kopyası söylüyor, resmi metinden teyit edemedim. Alternatif: Binance Vision (CC BY-NC-SA 4.0 + Vision Dataset Terms v1.0, 26.08.2026; türetilmiş grafikler de kapsamda, USDT bazlı). CoinGecko Demo: atıf zorunlu, ticari olmayan, yeniden dağıtım yok. | ✅ | ⚠️ yalnız ticari olmayan + atıf; ticari ise ❌ |
| Stooq | Önermiyorum | 2026 başından beri CAPTCHA'yla alınan API anahtarı ve günlük kota olduğu ikincil kaynaklarda geçiyor; kullanım koşullarını bulamadım. | belirsiz | belirsiz |

**Özet:** Kişisel prototip için yfinance + EVDS + Coin Metrics ile her şey yapılabilir. Yayınlanan ürün için şu an temiz olan tek kaynak EVDS (kur ve faiz). Hisse, ETF, altın için lisanslı bir sağlayıcı gerekir, BIST verisi için Borsa İstanbul lisansı. Bunu kaynak adaptör katmanıyla çözüyorum: `sources.yaml`'da kaynak değişir, pipeline'ın geri kalanı değişmez. `csv_manual` adaptörü lisanslı sağlayıcıdan gelecek dosyalar için hazır olur.

Bu bir hukuki görüş değil. Yayına çıkmadan önce her sağlayıcının güncel koşullarını yeniden okumak gerekir; son kontrol tarihini `DATA_SOURCES.md`'de tutacağım.

Tüm hisse ve ETF'lerde temettü ve bölünmeye göre düzeltilmiş kapanış (toplam getiri) kullanmayı öneriyorum, aksi halde temettü günlerinde sahte düşüşler olur.

---

## 7. Tahvil: bulduklarım ve kısıtları

1. **BIST-KYD DİBS endeksleri** (91, 182, 365, 547 gün, Tüm, Kısa, Orta, Uzun): TL devlet tahvili için doğru seri bu. Borsa İstanbul hesaplıyor ve kural seti açık. Ancak tarihsel günlük veriyi ücretsiz indirebileceğim bir yer **bulamadım**. Büyük ihtimalle BIST veri lisansı kapsamında. Fon raporlarında tek tük değerler var, sistematik kaynak değil.
2. **EVDS gösterge tahvil faizi:** Varsa getiri (faiz) serisi olur, fiyat değil. Fiyata çevirmek süre (duration) varsayımıyla yaklaşık hesap gerektirir. "Tahmin etme" dediğin için onayın olmadan yapmayacağım. Serinin EVDS'de olup olmadığını da henüz doğrulamadım.
3. **ABD Hazine ETF'leri, IEF (7–10 yıl) ve TLT (20+ yıl):** Veri kolay, düzeltilmiş kapanışla toplam getiri. Kısıt: TL'ye çevrildiğinde getirinin büyük kısmı USDTRY hareketinden geliyor, yani TL bazında "döviz" gibi görünür. Bu hem çeşitlendirme dersini bulandırır hem sınıf tahminini zorlaştırır. Hafifletme: senaryoda USD tahvil ETF'i varsa döviz sınıfından USDTRY yerine EURTRY/GBPTRY seçilir (yine de korelasyon yüksek kalır).

**Önerim:** MVP'de IEF/TLT (seçenek 3), kısıtı açıklama ekranında belirterek. Paralelde BIST-KYD verisi için Borsa İstanbul'a (vyk-marketing@borsaistanbul.com) sorabilirsin.

---

## 8. Takvim hizalama

- Ortak takvim: tüm hafta içi günler (Pzt–Cum).
- Her seri bu takvime reindex edilir; boşluklar (resmî tatil, bayram, ABD tatilleri) son kapanışla doldurulur (forward-fill) ve `filled` olarak işaretlenir. Doldurulan günde getiri 0 olur.
- Kripto: UTC 00:00 günlük kapanışı alınır, hafta sonu günleri atılır. Cumartesi-pazar hareketi pazartesi getirisine katlanır.
- Kapanış saatleri farklı: TCMB kuru 15:30 TR, BIST 18:00 TR, ABD 16:00 NY, kripto 00:00 UTC. Aynı tarihli değerler aynı ana ait değil. Günlük oyun için kabul edilebilir, açıklamada belirtilir.
- Kalite kuralı: bir pencerede herhangi bir varlıkta art arda 7'den fazla doldurulmuş gün veya toplamda %10'dan fazla doldurma varsa o pencere reddedilir (ör. 9 günlük bayram tatilleri). Eşikler `scenarios.yaml`'da.

---

## 9. Senaryo havuzu üretimi

- Pencere: 120 hafta içi gün (90 geçmiş + 30 oyun).
- Hedef 80 senaryo (en az 60). Sabit seed'le: 5 sınıftan 4'ü seç → her sınıftan o pencerede verisi olan bir varlık seç → pencere başlangıcını seç. Aynı başlangıçlar arasında en az 20 iş günü olsun.
- ETH verisi 2015 ortasından, BTC'ninki daha eskiden başlıyor; kripto içeren senaryolar buna göre sınırlanır.
- Rejim etiketi: oyun penceresinde benchmark'ın gerçekleşen oynaklığı ve drawdown'u tüm havuz içinde sıralanır; üst dilim "kriz", alt dilim "sakin". Havuzda en az %30 kriz, %30 sakin hedefi.
- "Kolay tanınır" bayrağı: `famous_periods.yaml`'daki tarih aralıklarıyla kesişen pencereler işaretlenir. Aday liste (senin onayınla): Mart 2020 (COVID), Ağustos 2018 TL kur şoku, Kasım–Aralık 2021 TL değer kaybı, Şubat 2023 deprem dönemi (BIST işlemlere ara vermişti), Mart 2025 BIST sert düşüşü, Kasım 2022 FTX çöküşü. Bayrak işaretli senaryolar havuzda kalır ama seçim permütasyonunda seyrek yerleştirilir (ya da tamamen çıkarılır, sen seç).

---

## 10. Arayüz

- Grafik: **Recharts** öneriyorum. Gerekçe:
  - Tarihleri gizlememiz gerekiyor. Recharts kategorik eksenle doğrudan "Gün −89 … Gün 0" gösterir. lightweight-charts zaman ekseni bazlı; sahte zaman damgası ve özel etiket biçimleyiciyle çalışır ama bu bir dolambaç.
  - Veri küçük (4 × 120 nokta); canvas performansına gerek yok.
  - React'e bildirimsel uyum: tur ayraçları (`ReferenceLine`), benchmark çizgisi, kendi portföy eğrisi kolayca eklenir.
  - MIT lisansı, atıf yükümlülüğü yok. lightweight-charts Apache-2.0 ve NOTICE dosyası TradingView atfı istiyor.
  - Bedeli: paket boyutu daha büyük. Gzip'te kabaca birkaç on KB fark var; kurulumda ölçüp raporlarım.
- Ekranlar: Giriş/kurallar → Dağıtım (4 mini grafik + kaydırıcılar, nakit otomatik kalan) → Tur sonucu → … → Sınıf tahmini → Açıklama + skor + paylaş.
- Mobil öncelikli, Türkçe, sayılar `tr-TR` biçiminde.
- Kalıcı not: "Bu bir eğitim oyunudur, yatırım tavsiyesi içermez. Geçmiş performans gelecek sonuçların göstergesi değildir."
- Veri atıf satırı (EVDS koşulu gereği "Kaynak: TCMB EVDS" ve diğerleri).
- localStorage anahtarları: `kp:v1:history` (gün → skor özeti), `kp:v1:streak`, `kp:v1:progress:<gün>` (yarıda kalan oyun). Hepsi try/catch içinde; erişim yoksa oyun hafızasız çalışır.

Paylaşım metni örneği:
```
Kör Portföy #127 — Skor 132 (benchmark 100)
Getiri +%8,4 · Benchmark +%3,1 · Maks. düşüş −%4,2
Turlar: 🟩🟩🟥🟩🟨🟩
Sınıf tahmini: 3/4 (+15)
```
Tur karesi: o turda benchmark'tan 0,5 puandan fazla iyi 🟩, ±0,5 içinde 🟨, kötü 🟥.

---

## 11. Aşamalar

1. **Veri pipeline'ı:** adaptörler, takvim, havuz üretimi, şema doğrulaması, pytest. Çıktı: `scenarios.json` + `DATA_SOURCES.md`.
2. **Oyun motoru + Vitest:** portföy, maliyetler, tur, benchmark, skor, paylaşım, determinizm testleri.
3. **UI:** dağıtım ve tur akışı, grafikler, localStorage.
4. **Sonuç ekranı:** açıklama, sınıf tahmini, skor dökümü, paylaşım.

Her aşama sonunda: çalıştırma komutları + eksikler listesi.

---

## Kaynaklar (31.10.2026'da kontrol edildi)

- TCMB EVDS Kullanım Şartları (PDF, Ekim 2026): https://evds3.tcmb.gov.tr/igmevdsms-dis/documents/showDocument?docId=18
- Borsa İstanbul SSS — Veri Dağıtım ve Endeks Lisanslama: https://borsaistanbul.com/sss/veri-dagitim-ve-endeks-lisanslama
- Borsa İstanbul — gecikmeli ve gün sonu verileri duyurusu (2014): https://borsaistanbul.com/duyuru/11991/borsa-istanbul-gecikmeli-ve-gun-sonu-verileri-ile-endeks-hesaplanmasi-hakkinda
- BIST-KYD Endeksleri Kural Seti: https://www.borsaistanbul.com/files/bist-kyd-endeksleri-kural-seti2.pdf
- Yahoo Terms of Service: https://legal.yahoo.com/xw/en/yahoo/terms/otos/index.html
- FRED Legal / Terms: https://fred.stlouisfed.org/legal/terms/
- Tiingo General docs: https://www.tiingo.com/documentation/general
- Coin Metrics Community Data: https://docs.coinmetrics.io/packages/coin-metrics-community-data
- Binance Vision Terms of Use: https://data.binance.vision/Binance_Vision-Terms_of_Use.pdf
- CoinGecko API plans: https://www.coingecko.com/en/api/pricing
- Stooq (ikincil): https://providers.apievangelist.com/providers/stooq/
