/**
 * Sürüm uyarısı. Uygulama açıldığında ve öne geldiğinde sunucudaki version.json'u ağdan ister:
 * - ulaşılamazsa: telefonda kayıtlı (belki eski) sürüm açık demektir → "Bağlantı yok" uyarısı;
 * - sunucudaki sürüm farklıysa: yeni sürüm yayınlanmıştır → "YENİLE" düğmesi.
 * Yalnızca yayın derlemesinde çalışır (geliştirmede version.json yok).
 */
import { useEffect, useState } from "react";

type Status = "ok" | "offline" | "update";

async function check(): Promise<Status> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return "offline";
    const { build } = (await res.json()) as { build?: string };
    return build && build !== import.meta.env.VITE_BUILD_ID ? "update" : "ok";
  } catch {
    return "offline";
  }
}

export function VersionBanner() {
  const [status, setStatus] = useState<Status>("ok");
  // Kapatılan uyarı türü; durum değişirse (ör. bağlantı gelip yeni sürüm bulunursa) yeni uyarı yine çıkar
  const [dismissed, setDismissed] = useState<Status | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let alive = true;
    const run = () =>
      check().then((s) => {
        if (alive) setStatus(s);
      });
    const onVisible = () => document.visibilityState === "visible" && run();
    run();
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (status === "ok" || dismissed === status) return null;
  return (
    <div className={`version-banner ${status}`} role="status">
      {status === "offline" ? (
        <span>Sunucuya ulaşılamadı · telefondaki kayıtlı sürüm açık, güncel olmayabilir.</span>
      ) : (
        <>
          <span>Yeni sürüm hazır.</span>
          <button className="chip" onClick={() => window.location.reload()}>
            YENİLE
          </button>
        </>
      )}
      <button className="chip" aria-label="Uyarıyı kapat" onClick={() => setDismissed(status)}>
        ✕
      </button>
    </div>
  );
}
