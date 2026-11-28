// Başkan Dedi Ki service worker: uygulamayı yüklenebilir yapar ve tek oyunculu modu çevrimdışı çalıştırır.
// Sayfa (navigasyon) önce ağdan, yoksa önbellekten; derlenmiş dosyalar önce önbellekten gelir.
// Başka sitelere giden istekler (PeerJS eşleştirme sunucusu) ve version.json önbelleğe alınmaz.
// Önbellek adı derleme kimliğini taşır (vite.config.ts derlemede yazar): yeni sürüm yayınlanınca
// eski sürümün dosyaları "activate" adımında silinir, telefonda birikmez.
const CACHE = "bdk-__BUILD_ID__";
const CORE = ["./", "./manifest.webmanifest", "./favicon.svg", "./dance.svg", "./icon-192.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Sürüm kontrolü her zaman ağdan: ulaşılamazsa uygulama "kayıtlı sürüm" uyarısı gösterir
  if (url.pathname.endsWith("/version.json")) return;

  if (req.mode === "navigate") {
    // Oyunun sayfası "./" adıyla saklanır; gizlilik.html gibi ayrı sayfalar kendi adıyla
    // (yoksa çevrimdışı açılışta oyun yerine o sayfa gelirdi)
    const isApp = url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
    const key = isApp ? "./" : req;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(() => caches.match(key).then((hit) => hit || caches.match("./"))),
    );
    return;
  }

  // Menü fiyat şeridi her gün güncellenir: önce ağdan, yoksa son kayıtlı fiyatlar
  if (url.pathname.endsWith("/ticker.json")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("./ticker.json", copy));
          }
          return res;
        })
        .catch(() => caches.match("./ticker.json")),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
