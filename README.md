# Başkan Dedi Ki

(Çalışma adı: Kör Portföy. Repo, Vercel projesi ve iç kimlikler bu adla kaldı.)

8-bit görünümlü, eğitim amaçlı yatırım oyunu. Her oyun havuzdan rastgele bir geçmiş dönem açar; kurgusal başkan açıklamaları fiyatları değiştirir. Varlıklar yalnızca türleriyle (ABD Borsası, Altın…) görünür; oynanan dönem oyun sonunda açıklanır. Tek başına ya da odada arkadaşlarla oynanır. Yatırım tavsiyesi içermez.

```
pipeline/   Python: veri çekme, takvim hizalama, senaryo havuzu (çevrimdışı)
app/        React + Vite + TypeScript; src/engine = saf oyun motoru
docs/       PLAN.md (onaylanan plan), DATA_SOURCES.md (kaynaklar ve kısıtlar)
```

## 1. Veri pipeline'ı

Windows'ta uzun yol sorunu yüzünden sanal ortam kısa bir yolda: `%USERPROFILE%\.venvs\kor-portfoy`.

```bash
python -m venv %USERPROFILE%\.venvs\kor-portfoy
```
```bash
%USERPROFILE%\.venvs\kor-portfoy\Scripts\python -m pip install -r pipeline/requirements.txt
```

`pipeline/` klasöründe:

```bash
%USERPROFILE%\.venvs\kor-portfoy\Scripts\python -m kp_pipeline fetch
```
```bash
%USERPROFILE%\.venvs\kor-portfoy\Scripts\python -m kp_pipeline audit
```
```bash
%USERPROFILE%\.venvs\kor-portfoy\Scripts\python -m kp_pipeline build
```
```bash
%USERPROFILE%\.venvs\kor-portfoy\Scripts\python -m pytest -q tests
```

- `fetch`: Ağ gerektirir. Ham veriyi `raw/` altına yazar.
- `audit`: Ham serilerdeki en büyük günlük hareketleri listeler.
- `build`: Ağ kullanmaz ve deterministiktir. Havuzu `app/src/data/scenarios.json` dosyasına yazar.

Ayarlar `pipeline/config/` altında:

- `universe.yaml`: varlıklar ve her birinin kaynağı
- `scenarios.yaml`: havuz büyüklüğü, kotalar, seed
- `famous_periods.yaml`: kolay tanınan dönemler
- `period_events.yaml`: dönem notlarındaki olaylar

## 2. Oyun

`app/` klasöründe:

```bash
npm install
```
```bash
npm run dev
```
```bash
npm test
```
```bash
npm run build
```

Adresler:

- `/`: ana menü
- `?oyun=S-0042.<tohum>`: belirli bir normal oyun (senaryo + başkan açıklamaları tohumu)
- `?mp`: multiplayer girişi
- `?oda=ABCD`: multiplayer davet linki

Oyun kayıtları localStorage'da `kp:v4:*` anahtarlarında tutulur.

Komisyon, slippage ve skor parametreleri `app/src/config/costs.json` dosyasında.

## Skor

```
e_t  = r_t − c_t                        (nakde göre fazla günlük getiri)
S    = √N · ortalama(e) / max(std(e), 0,002)   (N = 80 oyun günü: 16 tur × 5 gün)
Q    = S − 5 · MaksDüşüş
Skor = kırp(100 + 25 · (Q_oyuncu − Q_benchmark), 0, 250)
```

Benchmark, ilk gün tüm varlıklara eşit ağırlıkla alınıp hiç dokunulmayan portföydür; oyunda "piyasa ortalaması" (EN "market average", ZH "市场平均") adıyla gösterilir. Benchmark'ı birebir kopyalayan oyuncu 100 alır.

## Varlık türleri

Havuzda 160 senaryo var. Her senaryoda her türden birer varlık bulunur: 8 varlık. Gerçek Bitcoin verisi Eylül 2014'te başladığı için 2014 öncesi 48 senaryoya Kripto Para, yükleme sırasında tohumdan üretilmiş bir geçmişle eklenir (`app/src/engine/crypto.ts`, `withCrypto`); oyun günlerinin fiyatları zaten simülasyondan gelir. Oyuncu varlıkların türünü baştan görür: BIST, ABD Borsası, Altın, ABD Tahvil, Kripto Para, Döviz, Petrol (Brent veya WTI), Emtia. **Emtia** tarım/gıda sepetidir (Invesco DB Agriculture Fund, DBA: buğday, mısır, soya, şeker, kahve, kakao, hayvancılık); gıda fiyatları artınca Emtia artar. İşlem maliyeti diğer ABD fonlarıyla aynı varsayılır.

Seçilen ağırlıklar yalnızca %5'in katlarıdır (%30, %45; %24 olmaz). Dokunulmayan varlığın ağırlığı fiyatla kayar (ör. %62,2); kaydırıcıya ilk dokunuşta en yakın %5 katına atlar. Kod: `app/src/engine/weights.ts`. Gerçek varlığın adı ve sembolü oyuncuya hiç gösterilmez; tarihler oyun sonunda açıklanır. Etiketler `pipeline/config/universe.yaml` içindeki `typeLabels` bölümünde.

## Başkan açıklamaları (kurgusal)

**Açılış:** Her yeni oyun "YEMİN TÖRENİ" ekranıyla başlar: 2024 seçimlerini kazanan Başkan (parodi) "Make America Great Again!" diye başlayan kısa bir konuşma yapar, kısa bir fanfar çalar; **OYUNA BAŞLA** (veya Enter / ekrana dokunma) ilk tura geçirir. Konuşma kurgusal parodidir ve ekranda böyle etiketlenir. Multiplayer'da da ilk turun başında gösterilir; tur süresi bu sırada işlemeye devam eder. Kayıtlı oyun ortasından açılırsa tekrar gösterilmez. Kod: `InaugurationScreen` (`app/src/ui/screens.tsx`).

Son tur hariç her turun (15 tur) sonunda "SON DAKİKA" ekranında parodi bir Başkan Trump açıklaması çıkar. 70'e yakın açıklama var; art arda oyunlarda bir önceki oyunun açıklamaları mümkün olduğunca tekrar edilmez (petrol, faiz, teknoloji, Türkiye, jeopolitik, sessiz günler). Olay listesi ve etkileri `app/src/engine/events.ts` ve `events-extra.ts` dosyalarında.

- **Oyunun kendi piyasası** (`app/src/engine/market.ts`, `simulateMarket`). Geçmiş (ilk karar gününe kadar) gerçek veridir; oyun günlerinin fiyatları gerçek veriden değil, açıklama ve haberlerden üretilir. Amaç oyun içi tutarlılık:
  - Açıklama bir varlığa "yükselir" diyorsa o varlık sonraki turda yükselir, "düşer" diyorsa düşer. Ters tepki yok.
  - Etki büyüklüğü açıklamadaki etkinin 0,8–1,2 katı (varlık başına ±%10).
  - Etki sonraki turun 5 gününe yayılır (%40, 25, 15, 10, 10) ve kalıcıdır.
  - Açıklamada adı geçmeyen varlık ortalamada nakit faizinin biraz üstünde kazanır: günlük `RISK_PREMIUM` (0,0005, oyun boyunca ≈ +%4). Böylece hiçbir şey yapmadan nakitte beklemek ortalamada piyasanın gerisinde kalır (ölçüm: tamamen nakit oyuncu medyan 51 puan, oyunların ~%11'inde 100'ü geçer; açıklamaları izleyen oyuncu ~230). Üstüne türüne göre küçük gürültü (`DAILY_VOL`: kripto en oynak, tahvil en sakin); gürültünün tur toplamının %30'u kalır (`NOISE_KEEP`).
  - Oyuncunun gördüğü TL fiyatı, açıklamanın yönünde ve en az planın %60'ı kadar (`MIN_SHARE`) hareket etmiş olarak turu bitirir: faiz, risk primi ve gürültü küçük bir "düşer"i yükselişe çeviremez.
  - Fiyatlar TL bazında üretilir; USD varlıklarda yerel fiyat kur hareketi çıkarılarak bulunur.
- Seçim oyunun tohumuna bağlıdır; aynı oyunu (aynı tohumu) oynayan herkes aynı açıklamaları görür.
- Açıklamalar hem oyuncunun hem benchmark'ın fiyatlarını etkiler.

### Piyasa yorumları

Her açıklamanın altında kurgusal bir kurumdan 1 yorum çıkar. Gerçek kurumlara söz atfedilmez.

- Yorum cevabı vermez, oyuncuya yorum payı bırakır (`playerComment`, `app/src/engine/events.ts`). Ölçülen dağılım:
  - ~%44 "odak": en çok etkilenecek varlığı söyler, yönünü söylemez ("Gözümüz Emtia üzerinde: bu açıklama orada sert fiyatlanabilir.").
  - ~%24 "yan etki": ana varlık dışındaki bir varlık için yön söyler.
  - ~%28 "genel": varlık ve yön vermeyen temkinli yorum. Kalanı etkisiz açıklamalar (golf gibi).
- Ana varlığın yönü hiçbir zaman doğrudan söylenmez. Yön söyleyen yorum ise hiç yanılmaz, çünkü piyasa her zaman açıklamanın yönünde gider.
- Sonuç ekranındaki yorumcu karnesi kaç yorumun haklı çıktığını gösterir.

### Dünya gündemi

Yorumun altında farklı bölgelerden 3 kurgusal ekonomi manşeti çıkar: Japonya ve Avrupa merkez bankaları, Çin ekonomisi, enerji, gıda (Emtia'yı etkiler), gelişen piyasalar gibi.

- Manşetler gösterge niteliğindedir ve fiyatları etkiler. Ana etki Başkan'ın açıklamasıdır; her manşetin etkisi en fazla birkaç puandır (açıklamalar %25'e kadar çıkar).
- Haber etkisi açıklamayla aynı tura, aynı 5 güne yayılır ve her zaman kendi yönündedir. Başkan'ın aynı varlık için söylediğine ters düşen haber etkisi sıfırlanır.
- Sonuç ekranının BAŞKAN sekmesinde her tur için Başkan'ın ve haberlerin etkisi ayrı satırlarda gösterilir.
- Bir oyunda aynı manşet iki kez çıkmaz. Aynı oyunu oynayan herkes aynı manşetleri görür.
- Havuz: `app/src/engine/worldNews.ts`.

## Oyun modları

Oynama sınırı yok.

- **Normal oyun:** Her başlatışta havuzdan rastgele bir senaryo ve rastgele başkan açıklamaları gelir. Yarım kalan oyuna menüdeki "DEVAM ET" ile dönülür. Menüde oynanan oyun sayısı, ortalama ve en iyi skor görünür.
- **Tekrarı azaltma** (`app/src/engine/variety.ts`): Tarayıcı, son oynanan 60 senaryoyu ve son görülen 21 açıklamayı hatırlar. Yeni oyunda bu senaryolar atlanır. Çok sayıda tohum denenir ve son görülen açıklamalarla en az çakışan tohum seçilir. Multiplayer'da oda sahibinin geçmişi kullanılır.
- **Tur geçişleri:** Her tur kartında farklı bir 8-bit sahne çıkar (`app/src/ui/scenes.tsx`): borsa salonu, gece Manhattan, petrol sahası, altın kasası, kripto ekranı, başkanlık sarayı, Kapalıçarşı, petrol tankeri. Sıra her oyunda tohumdan karıştırılır; 8 sahne 16 turda ikişer kez çıkar.
- **Multiplayer:** Aşağıda anlatılıyor.

## Oyun uzunluğu

Bir oyun 16 tur sürer, her tur 5 işlem günüdür; toplam 80 işlem günü, yaklaşık 4 aylık bir dönem. Bir tur yaklaşık 1 dakika sürer, yani oyun 16–20 dakikadır.

**Renkler ve grafikler:** Her varlık türü kendi rengine benzer renkte çizilir: altın sarı, Bitcoin/kripto turuncu, döviz (dolar) yeşil, BIST kırmızı, ABD borsası mavi, ABD tahvil kâğıt beyazı, petrol ham petrol kahvesi, emtia buğday rengi (`ASSET_COLORS`, `app/src/ui/charts.tsx`). Grafiklerde yatay eksen "Geçmiş / Tur 1 / Tur 9 / Son", dikey eksen oyun başına göre yuvarlak yüzde değişim (−%10, %0, +%10…) yazar; beyaz kesikli çizgi bugünü gösterir. Tur sayısı `pipeline/config/scenarios.yaml` dosyasındaki `rounds` ayarıyla belirlenir; değiştirince `build` ile havuz yeniden üretilmelidir.

## Logo

8-bit, 32×32 piksel parodi başkan karikatürü. Kaynak `app/src/ui/logoArt.ts`, üretim komutu `npm run logo`. Komut `public/logo.svg` dosyasını yazar; dosyanın kaynakla güncel olup olmadığını bir test kontrol eder. Gerçek bir kişinin karikatürü olduğu için logo yalnızca ücretsiz, parodi amaçlı bu oyun için uygundur. Ticari bir ürüne dönüşürse değiştirilmesi önerilir.

**Uygulama ikonu ve açılış:** İkonlar menüdeki dans eden Başkan'dan üretilir (kaynak `app/src/ui/danceArt.ts`, aynı `npm run logo` komutu): `favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (Android'in yuvarlak/kare kırpması için boşluklu) ve `apple-touch-icon.png` (iPhone). İkonların arka planı manifest'teki `background_color` ile aynıdır; Android uygulamayı açarken ikonu bu renk üzerinde gösterdiği için ayrı bir kare görünmez. Android'in bu açılış ekranı hareket edemez, bu yüzden ikon tek bir dans pozudur. Ardından oyun yüklenirken `index.html` içindeki ekranda hareketli `dance.svg` (4 kare) oynar.

## Telefona yükleme (PWA)

Oyun, uygulama mağazası olmadan telefonun ana ekranına eklenebilir.

- Menüdeki **📲 TELEFONA YÜKLE** düğmesi Android'de (Chrome, Edge, Samsung Internet) tarayıcının yükleme penceresini açar. Tarayıcı bu pencereyi henüz sunmuyorsa veya iPhone'daysa adım adım talimat gösterilir (iPhone: Safari → Paylaş → Ana Ekrana Ekle). Oyun zaten yüklü açıldıysa düğme gizlenir.
- `app/public/manifest.webmanifest` uygulama adını, ikonları ve tam ekran (standalone, dikey) açılışı tanımlar.
- `app/public/sw.js` service worker'dır. Sayfayı önce ağdan, olmazsa önbellekten açar (oyun sayfası ile `gizlilik.html` gibi ayrı sayfalar ayrı saklanır); derlenmiş dosyaları önbellekten verir. Önbellek adı derleme kimliğini taşır; yeni sürümde eski sürümün dosyaları silinir. İlk açılıştan sonra normal oyun internetsiz de çalışır. Multiplayer için internet gerekir (eşleştirme sunucusu önbelleğe alınmaz). Service worker yalnızca üretim derlemesinde kaydolur (`app/src/ui/install.ts`), geliştirme sunucusunu etkilemez.
- **Sürüm adı:** `app/package.json` içindeki `version` (ör. 1.6.0 → ekranda "Sürüm 1.6"). İlk yayın 1.0'dı; her yayında ikinci hane bir artırılır (1.6 → 1.7). Ayarlar panelinin altında sürüm ve güncellik durumu görünür: "✔ Güncel", "Yeni sürüm var (1.7) · YENİLE" veya "kontrol edilemedi".
- **Sürüm uyarısı:** Her derleme `version.json` dosyasına kendi kimliğini ve sürüm adını yazar (kimlik uygulama dosyalarının içerik özetidir; günlük fiyat şeridi güncellemesi kimliği değiştirmez, bu yüzden boş yere uyarı çıkmaz). Uygulama açılınca ve öne gelince bu dosyayı ağdan ister (service worker önbelleğe almaz). Sunucuya ulaşamazsa ekranın altında "kayıtlı sürüm açık, güncel olmayabilir" uyarısı çıkar. Sunucudaki sürüm farklıysa "Yeni sürüm hazır · YENİLE" çıkar. Kod: `app/src/ui/version.tsx`.

## Menüdeki fiyat şeridi

Ana menünün altındaki kayan şerit gerçek **son kapanış** fiyatlarını ve günlük değişimi gösterir: BIST 100, S&P 500 (SPY), gram altın, dolar, euro, Brent petrol, Bitcoin, ABD tahvil (TLT), Emtia (DBA). Fiyatlar anlık değildir.

- `pipeline/kp_pipeline/ticker.py` ham verinin son iki kapanışından `app/public/ticker.json` üretir (`python -m kp_pipeline ticker`).
- `.github/workflows/ticker.yml` her iş günü 22:30 UTC'de (01:30 TSİ, ABD borsaları kapandıktan sonra) fiyatları Yahoo'dan çeker, dosyayı üretir ve değiştiyse main'e commit eder; Vercel siteyi yeniden yayınlar. GitHub → Actions → "Fiyat şeridi" → Run workflow ile elle de çalıştırılabilir.
- Uygulama dosyayı önce ağdan ister; internet yoksa en son kayıtlı fiyatları, o da yoksa fiyatsız bir başlık gösterir.

## Ses efektleri ve oyun içi ayarlar

- **Ses efektleri** (`app/src/ui/sound.ts`): Ses dosyası kullanılmaz; 8-bit efektler Web Audio ile anında üretilir (lisans gerektirmez, internetsiz çalışır). Düğme tıklaması, tur kartı, işlemler (yazar kasa), oynatmada günlük yükseliş/düşüş, tur sonucu, SON DAKİKA alarmı, Başkan'ın konuşması ve oyun sonu (kazandın/kaybettin) için ayrı efekt var. Tarayıcılar sesi ilk dokunuştan sonra açar.
- **Ayarlar** (`app/src/ui/settings.tsx`): Oyun sırasında sağ üstteki ⚙ düğmesi bir panel açar. Multiplayer'da düğme üstteki oda şeridindedir.
  - Ses efektlerini açma/kapama. Ayar cihazda saklanır, varsayılan açık.
  - Kurallar (ana menüdeki "Nasıl oynanır" ile aynı metin).
  - Oyundan çıkış, onay ister. Normal oyunda ilerleme kaydedilir; menüdeki DEVAM ET ile dönülür. Multiplayer'da oda sahibi çıkarsa oda herkes için kapanır.
  - Panel açıkken Enter kısayolu çalışmaz, Escape paneli kapatır.

## Tek ekran düzeni

Telefonda hiçbir ekran aşağı kaydırılmaz. Her ekran tam olarak görünür yüksekliğe (`100dvh`) sığar; fazla yer kalan kısım (genelde grafik) esner.

- **Dağılım:** Her varlık tek satır: tür ikonu, ad, son 5 günlük değişim, ağırlık kaydırıcısı ve yüzde (kaydırıcı hep açık). Satıra dokununca varlık açıklaması açılır ve grafik alanında yalnızca o varlığın tek çizgilik grafiği görünür (◀ TÜMÜ ile geri). Grafik alanı varsayılan olarak çok çizgili grafik değil, sütun grafiğidir: 1 HAFTA / 1 AY / 3 AY seçilen dönemde her varlığın yüzde değişimi (artan yukarı, azalan aşağı, en çok artan solda). Grafik lejantı yalnızca tür ikonlarından oluşur.
- **Oynatma (tur sonu):** Çizgi grafik yok; sade bir kart: portföy değeri ve bu turki değişim, turu etkileyen Başkan açıklaması, üç kutu (bu tur sen / eşit dağılım / komisyon) ve portföydeki her varlığın (ve nakdin) bu turda kaç TL kazandırdığını ya da kaybettirdiğini gösteren sağa-sola çubuklar. Çubuklar gün gün büyür; 5'ten çok varlık varsa en çok etkileyen 4'ü ayrı, kalanlar tek "Diğer" satırında. Altta "Tur tur karne": her tur için sen ve eşit dağılımın getirisi yan yana sütun (kazanç yukarı, kayıp aşağı), kaç turda önde olduğun. Multiplayer'da altına tur sıralaması eklenir.
- **Son dakika:** Başkan ve konuşma balonu yan yana, altında piyasa yorumu ve dünya gündemi.
- **Sonuç:** Sekmeler: SIRA (multiplayer), KARNE, BAŞKAN (açıklamalar ◀ ▶ ile tek tek), PAYLAŞ. Gerçek tarihler, gerçek getiriler ve dönem notu gösterilmez: oyun gerçek dönemleri tahmin etmek değil, açıklamaları okumak üzerine. Yeni oyun ve menü düğmeleri hep altta durur.
- **Nasıl oynanır** ve **yükleme talimatı** menünün üstünde pencere olarak açılır.
- Kısa ekranlarda (yükseklik ≤ 640 px) yazılar ve düğmeler küçülür. Çok küçük ekranlarda veya yatay telefonda bir bölüm sığmazsa ekranın tamamı değil, yalnızca o bölüm kendi içinde kayar.
- 375×667 (iPhone SE/8) ve 360×600 (tarayıcı çubukları açıkken küçük Android) boyutlarında 7 varlıklı senaryo ve multiplayer ekranlarıyla denendi.

## Multiplayer (oda)

- **Oda kurma:** Biri **ODA KUR** der ve 4 harfli bir kod alır. Diğerleri menüden **MULTİPLAYER**'a girip kodu yazar; 4 harf tamamlanınca odaya otomatik girilir, link paylaşmak gerekmez. Ad girmek isteğe bağlıdır (girilmezse "Oyuncu 42" gibi bir ad verilir). Kodlarda I ve O harfi yoktur; yazılırsa uyarı çıkar. En fazla 8 kişi. Davet linki (`?oda=ABCD`) de çalışmaya devam eder.
- **Başlatma:** Oda sahibi tur süresini seçer (60/90/120/180 sn) ve en az 2 kişiyle başlatır. Senaryo ve açıklama tohumu rastgele seçilir; herkes aynısını görür.
- **Turlar:** Kararlar tur bitene kadar gizlidir. Herkes gönderince ya da süre dolunca tur kapanır; göndermeyen "değiştirmeden devam" sayılır. Süreye animasyon ve haber okuma da dahildir.
- **Sıralama:** Her turdan sonra portföy değerine göre canlı sıralama, sonda risk ayarlı skora göre final sıralaması gösterilir. Oda sahibi aynı odada yeni oyun başlatabilir.

### Nasıl çalışır

Sunucu yok. Bağlantı tarayıcıdan tarayıcıya kurulur (WebRTC, `peerjs`).

- **Eşleştirme:** Oyuncuların birbirini bulması için PeerJS'in ücretsiz bulut sunucusu (0.peerjs.com) kullanılır. Oyun verisi doğrudan tarayıcılar arasında akar.
- **Oda yönetimi:** Oda yöneticisi (`app/src/multiplayer/rooms.ts`) oda sahibinin sekmesinde çalışır. Sekme kapanırsa oda kapanır; misafirler birkaç saniye içinde "Oda sahibi oyundan ayrıldı" mesajı görür.
- **Skorlar:** Oda yalnızca hedef ağırlıkları iletir. Her oyuncunun değeri ve skoru, kararlarından motorla her cihazda yeniden hesaplanır (`app/src/multiplayer/standings.ts`).
- **Ağ kısıtı:** TURN sunucusu olmadığı için bazı kurumsal veya mobil ağlarda bağlantı kurulamayabilir.

## Dil desteği (Türkçe, İngilizce, Çince)

- **Seçim:** İlk açılışta telefonun diline göre seçilir (Türkçe → TR, Çince → 中文, diğerleri → EN). Menünün sol üstündeki **TR / EN / 中文** düğmeleri ve normal oyunda ⚙ ayarlar paneliyle değiştirilir; seçim telefonda saklanır. Dil değişince sayfa yeniden yüklenir; normal oyunun ilerlemesi kayıtlı olduğu için kaybolmaz. Multiplayer'da ayarlarda dil seçimi gösterilmez (yeniden yükleme odadan düşürür).
- **Nasıl çalışır:** Metinler kodda Türkçe yazılır ve `t("Türkçe metin")` ile çevrilir (`app/src/i18n/`). Çeviriler Türkçe metni anahtar olarak kullanır: arayüz `UI_EN` / `UI_ZH`, oyun içeriği (Başkan açıklamaları, piyasa yorumları, dünya haberleri, kurgusal kurumlar, varlık adları, dönem notlarındaki tarihî olaylar, fiyat şeridi) `CONTENT_EN` / `CONTENT_ZH`. Senaryo dosyası Türkçe üretilir ve yüklenirken bir kez çevrilir (`app/src/ui/content.ts`); dönem notları kalıplara göre çevrilir.
- **Denetim:** `i18n.test.ts` koddaki her `t(...)` metninin ve tüm oyun içeriğinin iki dilde de çevrildiğini, `{değişken}`lerin korunduğunu ve dönem notlarında Türkçe kalmadığını denetler. Yeni metin eklerken iki çeviri dosyasına da eklenmeli.
- **Biçimler:** İngilizce ve Çincede sayılar "1,234.5" ve "+8.4%" biçiminde, tarihler dile göre ("8 July 2014", "2014年7月8日") yazılır. Para birimi her dilde TL'dir (oyun TL bazlı hesaplanır).
- **Çince yazı tipi:** Piksel yazı tiplerinde Çince karakter yok; Çince metinler telefonun kendi Çince yazı tipiyle görünür (ek indirme yok).
- **Takma ad:** Skor tablosu takma adları Latin harfleri ve Türkçe harflerle sınırlı (Firestore kurallarıyla aynı); Çince takma ad şimdilik desteklenmiyor.

## Google ile giriş ve skor tablosu

- **Giriş isteğe bağlı:** Oyun girişsiz oynanır. Menünün sağ üstündeki **G GİRİŞ YAP** ile Google hesabıyla girilir; ilk girişte tabloda görünecek bir takma ad seçilir (3–16 karakter, benzersiz, sonradan değişmez). Gerçek ad ve e-posta hiçbir yerde gösterilmez.
- **Skor gönderme:** Girişliyken oyun bitince skor kendiliğinden gönderilir (tek oyunculu ve multiplayer). Tabloda kişi başı **en iyi skor** durur. Aynı oyun linki bir kez sayılır, yeniden oynayarak skor yükseltilemez.
- **Tablo:** Menüdeki **🏆 SKOR TABLOSU** ya da `?skor`. İlk 50 kişi; oyuncu ilk 50'de değilse kendi sırası en altta görünür.
- **Altyapı:** Firebase Authentication (Google) + Firestore. Kod `app/src/online/`; Firebase yalnızca gerektiğinde ayrı bir parça olarak yüklenir.
- **Ayar:** Derleme şu ortam değişkenlerini okur: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (yerelde `app/.env.local`, canlıda Vercel ortam değişkenleri). Bunlar yoksa giriş düğmesi gizlenir, tablo sayfası "henüz çevrimiçi değil" der.
- **Güvenlik kuralları:** `firestore.rules`. Firebase konsolu → Firestore → Rules sekmesine yapıştırılır. Takma ad biçimini, skor aralığını (0–250), "her oyun bir kez" kuralını ve en iyi skorun yalnızca yükselebileceğini zorlar. Oyuncu yalnızca kendi kayıtlarını silebilir (hesap silme için).
- **Hesap silme:** Skor tablosu sayfasının altındaki **Hesabı sil** (girişliyken). Oyuncunun tüm oyun kayıtlarını, tablo satırını, takma adını ve Firebase giriş kaydını siler; Google hesabına dokunmaz. Firebase son birkaç dakikada giriş yapılmamışsa Google penceresiyle yeniden doğrulama ister. Kod: `deleteAccount` (`app/src/online/backend.ts`). Google Play bu özelliği hem uygulama içinde hem de bir web adresinde şart koşar; web adresi `hesap-sil.html`.
- **Gizlilik politikası:** `app/public/gizlilik.html` (Türkçe + İngilizce). Oyundan "Nasıl oynanır" penceresi, ⚙ ayarlar ve skor tablosu sayfasından açılır. Toplanan veri değişirse (ör. analitik, reklam) bu sayfa ve Play'deki veri güvenliği formu birlikte güncellenmeli.
- **Geliştirme:** Skor yalnızca yayın sürümünden gönderilir; yerelde (`npm run dev`) oynanan test oyunları gerçek tabloya yazmaz.
- **Sınır:** Skor tarayıcıda hesaplanır; kararlı biri 0–250 aralığında sahte skor yazabilir. Sunucuda yeniden hesaplama Cloud Functions (ücretli Blaze planı) gerektirir. Her kayıtta oyun anahtarı saklandığından skorlar sonradan doğrulanabilir.

## Yayın (Vercel)

- **Adres:** https://the-president-says.vercel.app (Vercel projesi `the-president-says`). Eski adres kor-portfoy.vercel.app kalıcı olarak (308) yeni adrese yönlenir; yeni adres Firebase'de izinli alan adı olarak ekli.
- **Proje ayarları:** Vercel projesinin kök dizini `app/`, framework Vite, derleme `npm run build`, çıktı `dist`.
- **Otomatik yayın:** GitHub'a her push'ta otomatik yayınlanır.
- **Veri koşulları:** Oyundaki fiyat verisi Yahoo Finance'ten gelir ve Yahoo yalnızca kişisel kullanıma izin verir. Herkese açık yayın bu koşullarla çelişir; bu risk proje sahibince kabul edildi. Ayrıntılar `docs/DATA_SOURCES.md` içinde.
