/**
 * "Telefona yükle" desteği.
 * Chrome/Edge/Samsung (Android) `beforeinstallprompt` olayı verir; bunu yakalayıp düğmeyle tetikleriz.
 * iPhone/iPad Safari bu olayı desteklemez; orada "Paylaş → Ana Ekrana Ekle" adımları gösterilir.
 * Olay sayfa açılır açılmaz gelebileceği için dinleyici bu modül yüklenirken kurulur (main.tsx içe aktarır).
 */
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installedNow = true;
    deferred = null;
    notify();
  });
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* çevrimdışı destek isteğe bağlı; kayıt başarısızsa oyun yine çalışır */
    });
  });
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return {
    installed: installedNow || isStandalone(),
    canPrompt: deferred !== null,
    ios: isIOS(),
    async prompt(): Promise<boolean> {
      if (!deferred) return false;
      const ev = deferred;
      deferred = null;
      await ev.prompt();
      const choice = await ev.userChoice;
      notify();
      return choice.outcome === "accepted";
    },
  };
}
