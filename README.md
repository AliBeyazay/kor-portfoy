# Başkan Dedi Ki

(Çalışma adı: Kör Portföy. Repo, Vercel projesi ve iç kimlikler bu adla kaldı.)

Günde bir kez oynanan, 8-bit görünümlü eğitim amaçlı yatırım oyunu. Herkes aynı gün aynı senaryoyu oynar. Varlıkların kimliği ve dönem oyun sonunda açıklanır. Yatırım tavsiyesi içermez.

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

Test için iki URL parametresi var: `?tarih=2026-11-05` başka bir günün oyununu açar, `?senaryo=S-0042` belirli bir senaryoyu açar. Oyun kayıtları localStorage'da `kp:v1:*` anahtarlarında tutulur.

Komisyon, slippage ve skor parametreleri `app/src/config/costs.json` dosyasında.

## Skor

```
e_t  = r_t − c_t                        (nakde göre fazla günlük getiri)
S    = √30 · ortalama(e) / max(std(e), 0,002)
Q    = S − 5 · MaksDüşüş
Skor = kırp(100 + 25 · (Q_oyuncu − Q_benchmark), 0, 250)
```

Benchmark, ilk gün %25'er alınıp hiç dokunulmayan portföydür. Benchmark'ı birebir kopyalayan oyuncu 100 alır.

## Varlık türleri

Her senaryoda her türden birer varlık bulunur: 6 varlık, kripto verisinin olmadığı 2014 öncesi dönemlerde 5 varlık. Oyuncu varlıkların türünü baştan görür: Borsa İstanbul, ABD Borsası, Altın, ABD Devlet Tahvili, Kripto Para, Döviz. Tam kimlik (isim, sembol) ve tarihler oyun sonunda açıklanır. Etiketler `pipeline/config/universe.yaml` içindeki `typeLabels` bölümünde.

## Başkan açıklamaları (kurgusal)

İlk 5 turun her birinin sonunda "SON DAKİKA" ekranında parodi bir Başkan Trump açıklaması çıkar. Olay listesi ve etkileri `app/src/engine/events.ts` dosyasında.

- Açıklamanın etkisi sonraki turun 5 gününe yayılır (%40, 25, 15, 10, 10) ve kalıcıdır.
- Şiddet 0,4–1,5 kat arasında değişir. %15 olasılıkla piyasa ters tepki verir.
- Seçim gün numarasına bağlıdır, aynı gün herkes aynı açıklamaları görür.
- Açıklamalar hem oyuncunun hem benchmark'ın fiyatlarını etkiler.
- Sonuç ekranında her varlık için oyundaki ve gerçek tarihsel getiri yan yana gösterilir.

### Piyasa yorumları

Her açıklamanın altında kurgusal kurumlardan 3 yorum çıkar. Gerçek kurumlara söz atfedilmez.

- 2 yorum beklenen etkiyi söyler, 1 yorum ters görüştür.
- Piyasa ters tepki verirse beklenti yorumları yanılır, ters görüş haklı çıkar.
- Sonuç ekranındaki yorumcu karnesi kimin haklı çıktığını gösterir.

## Oyun modları

- **Günün oyunu:** Herkes aynı gün aynı senaryoyu ve aynı açıklamaları oynar. Seri ve istatistikler bundan sayılır.
- **Serbest oyun (sınırsız):** Havuzdan rastgele senaryo ve rastgele başkan açıklamalarıyla açılır (`?serbest=S-0042.<tohum>`). İstediğin kadar oynanır; günlük seriye sayılmaz.
- **Düello:** Aşağıda anlatılıyor.
- **Oda modu (gerçek zamanlı, henüz bağlı değil):**
  - Oda yönetimi mantığı hazır ve testli: `app/server/rooms.ts`, `app/src/multiplayer/protocol.ts`.
  - Vercel uzun süreli WebSocket sunucusu çalıştıramadığı için şimdilik arayüze bağlanmadı.
  - Devamı için iki yol var: ayrı bir Node sunucusu ya da gerçek zamanlı bir servis (ör. Supabase Realtime).

## Yayın (Vercel)

- **Proje ayarları:** Vercel projesinin kök dizini `app/`, framework Vite, derleme `npm run build`, çıktı `dist`.
- **Otomatik yayın:** GitHub'a her push'ta otomatik yayınlanır.
- **Veri koşulları:** Oyundaki fiyat verisi Yahoo Finance'ten gelir ve Yahoo yalnızca kişisel kullanıma izin verir. Herkese açık yayın bu koşullarla çelişir; bu risk proje sahibince kabul edildi. Ayrıntılar `docs/DATA_SOURCES.md` içinde.

## Çok oyunculu: linkle düello

Oyun sonunda "DÜELLO LİNKİ" oluşturulur (`?duello=<kod>`). Sunucu gerekmez.

- **Linkin içeriği:** tarih, senaryo, oyuncu adı ve her turdaki hedef ağırlıklar.
- **Arkadaşın oyunu:** aynı senaryoyu aynı açıklamalarla oynar.
- **Rakibin skoru:** kararlarından motorla yeniden hesaplanır, linkle elle değiştirilemez.
- **Sonunda:** VS paneli, tur tur karşılaştırma, rakibin kararları ve rövanş linki gösterilir.
- **İstatistikler:** Düello oyunları günlük seri ve istatistiklere sayılmaz.

Serbest oyundan oluşturulan düello linki tohumu da taşır, böylece arkadaşın aynı açıklamaları görür.
