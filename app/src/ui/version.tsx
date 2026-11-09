/**
 * Sürüm bilgisi ve uyarısı. Uygulama açıldığında ve öne geldiğinde sunucudaki version.json'u ağdan ister:
 * - ulaşılamazsa: telefonda kayıtlı (belki eski) sürüm açık demektir → "Bağlantı yok" uyarısı;
 * - sunucudaki derleme farklıysa: yeni sürüm yayınlanmıştır → "YENİLE" düğmesi.
 * Sonuç tek yerde tutulur; alttaki uyarı şeridi ve ayarlar panelindeki sürüm satırı aynı bilgiyi gösterir.
 * Kontrol yalnızca yayın derlemesinde yapılır (geliştirmede version.json yok).
 */
import { useEffect, useState } from "react";
import { t } from "../i18n";

/** Oyunun sürüm adı ("1.6"): package.json'daki sürümün ilk iki hanesi. */
export const APP_VERSION = String(import.meta.env.VITE_APP_VERSION ?? "0.0").split(".").slice(0, 2).join(".");

export type VersionStatus = "checking" | "ok" | "offline" | "update" | "dev";

interface VersionState {
  status: VersionStatus;
  /** Sunucudaki sürüm adı (yeni sürüm varsa gösterilir). */
  latest?: string;
}

let state: VersionState = { status: import.meta.env.PROD ? "checking" : "dev" };
const listeners = new Set<() => void>();

async function check(): Promise<VersionState> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return { status: "offline" };
    const { build, version } = (await res.json()) as { build?: string; version?: string };
    const latest = version ? version.split(".").slice(0, 2).join(".") : undefined;
    return build && build !== import.meta.env.VITE_BUILD_ID ? { status: "update", latest } : { status: "ok", latest };
  } catch {
    return { status: "offline" };
  }
}

/** Sunucuyu yeniden sorar (uygulama açılınca, öne gelince, ayarlar açılınca). */
export function refreshVersion() {
  if (!import.meta.env.PROD) return;
  void check().then((s) => {
    state = s;
    listeners.forEach((l) => l());
  });
}

export function useVersionStatus(): VersionState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}

export function VersionBanner() {
  const { status } = useVersionStatus();
  // Kapatılan uyarı türü; durum değişirse (ör. bağlantı gelip yeni sürüm bulunursa) yeni uyarı yine çıkar
  const [dismissed, setDismissed] = useState<VersionStatus | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const onVisible = () => document.visibilityState === "visible" && refreshVersion();
    refreshVersion();
    window.addEventListener("online", refreshVersion);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", refreshVersion);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if ((status !== "offline" && status !== "update") || dismissed === status) return null;
  return (
    <div className={`version-banner ${status}`} role="status">
      {status === "offline" ? (
        <span>{t("Sunucuya ulaşılamadı · telefondaki kayıtlı sürüm açık, güncel olmayabilir.")}</span>
      ) : (
        <>
          <span>{t("Yeni sürüm hazır.")}</span>
          <button className="chip" onClick={() => window.location.reload()}>
            {t("YENİLE")}
          </button>
        </>
      )}
      <button className="chip" aria-label={t("Uyarıyı kapat")} onClick={() => setDismissed(status)}>
        ✕
      </button>
    </div>
  );
}

/** Ayarlar panelindeki sürüm satırı. */
export function VersionLine() {
  const { status, latest } = useVersionStatus();
  useEffect(refreshVersion, []);
  return (
    <div className="version-line small">
      <span>{t("Sürüm {v}", { v: APP_VERSION })}</span>
      {status === "ok" && <span className="up"> · ✔ {t("Güncel")}</span>}
      {status === "checking" && <span className="muted"> · {t("kontrol ediliyor…")}</span>}
      {status === "offline" && <span style={{ color: "var(--orange)" }}> · {t("kontrol edilemedi (bağlantı yok)")}</span>}
      {status === "dev" && <span className="muted"> · {t("geliştirme")}</span>}
      {status === "update" && (
        <>
          <span style={{ color: "var(--yellow)" }}> · {t("Yeni sürüm var")}{latest ? ` (${latest})` : ""}</span>{" "}
          <button className="chip" onClick={() => window.location.reload()}>
            {t("YENİLE")}
          </button>
        </>
      )}
    </div>
  );
}
