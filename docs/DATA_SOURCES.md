# Veri kaynakları ve kullanım koşulları

Son kontrol: 31.10.2026. Bu proje **kişisel prototip** olarak yapılandırıldı. Yayınlanan bir ürüne dönüşürse aşağıdaki "Yayın" sütunu yeniden değerlendirilmeli. Bu belge hukuki görüş değildir.

| Seri | Şu an kullanılan | Koşullar | Kişisel | Yayın |
|---|---|---|---|---|
| BIST 100, BIST hisseleri | Yahoo Finance (yfinance) | Yahoo: kişisel, devredilemez lisans. Borsa İstanbul verisini dağıtmak için lisans gerekiyor (gün sonu verisi dahil, 2014 duyurusu). | ✅ | ❌ |
| ABD hisseleri/ETF'ler | Yahoo Finance | Kişisel kullanım | ✅ | ❌ |
| Ons altın | Yahoo `GC=F` (COMEX vadeli, spot değil) | Kişisel kullanım | ✅ | ❌ |
| Gram altın | Türetilmiş: GC=F × USD/TRY ÷ 31,1035 | Kaynak serilerin koşulları | ✅ | ❌ |
| Tahvil | Yahoo `IEF`, `TLT` (ABD Hazine ETF'leri) | Kişisel kullanım | ✅ | ❌ |
| BTC, ETH | Yahoo `BTC-USD`, `ETH-USD` | Kişisel kullanım | ✅ | ❌ |
| Brent, WTI ham petrol | Yahoo `BZ=F`, `CL=F` (vadeli kontratlar) | Kişisel kullanım. WTI 20.04.2020'de negatif kapandığı için o gün veri dışı kalır, ileri doldurulur. | ✅ | ❌ |
| USD/TRY, EUR/TRY, GBP/TRY | Yahoo `TRY=X`, `EURTRY=X`, `GBPTRY=X` | Kişisel kullanım | ✅ | ❌ |
| Nakit faizi | TCMB "1 Hafta Repo" karar tablosu (web sayfası) | TCMB/EVDS: kaynak gösterilerek yayımlanabilir; ürüne konulursa kullanıcıya ek ücret yansıtılamaz | ✅ | ✅ atıfla |

Kullanılabilir ama etkin olmayan kaynaklar:

- **TCMB EVDS** (`sources/evds.py`): Kur serileri için yayına uygun kaynak. API anahtarı olmadığı için **test edilmedi**. `EVDS_API_KEY` ortam değişkenini tanımlayıp `config/universe.yaml` içinde `market.usdtry` satırını değiştirerek etkinleştirilir.
- **Coin Metrics Community API**: Bu makineden TLS sertifika doğrulaması başarısız oldu. Doğrulamayı kapatmadım, bu yüzden kripto verisi de Yahoo'dan geliyor.
- **Elle CSV** (`sources/csv_manual.py`): Lisanslı bir sağlayıcıdan (ör. BIST-KYD DİBS endeksi) gelecek dosyalar için hazır.

## Bilinen veri kısıtları

- **Kurgusal şoklar:** Oyundaki fiyatlar saf tarihsel veri değildir. İlk 5 turun sonunda yapılan kurgusal "Başkan açıklamaları" sonraki turların fiyatlarına şok olarak eklenir (`app/src/engine/events.ts`). Tarihsel seri `reveal` ekranında "gerçekte" diye ayrıca gösterilir.
- **Tahvil:** ABD Hazine ETF'leri TL'ye çevrildiğinde getirinin büyük kısmı USD/TRY'den gelir. Bu yüzden senaryoda USD tahvil varken döviz sınıfından USD/TRY seçilmez.
- **Nakit faizi:** Politika faizi, 2011–2018 koridor döneminde ve Mart 2025 gibi ara kararlarda fiilî fonlama maliyetinden farklıdır. Örneğin Mart 2025'te üst bant %46'ya çıkarıldı ama politika faizi %42,5'te kaldı. Seri 20.05.2010'da başladığı için oyun pencereleri bu tarihten sonra başlar.
- **Kapanış saatleri:** Kapanış saatleri farklıdır: TCMB/Yahoo kuru, BIST 18:00, ABD 16:00 NY, kripto 00:00 UTC. Aynı tarihli değerler aynı ana ait değildir.
- **Takvim:** Ortak takvim hafta içi günlerdir. Tatiller en fazla 7 gün ileri doldurulur; bir pencerede doldurulmuş gün oranı %10'u geçerse pencere reddedilir.
- **Kripto:** Hafta sonu hareketi pazartesi getirisine katlanır.
- **Altın:** GC=F vadeli kontrattır, vade geçişlerinde küçük sıçramalar olabilir.
