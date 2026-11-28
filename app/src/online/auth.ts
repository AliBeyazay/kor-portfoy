/**
 * Google ile giriş durumu. Bileşenler useAuth() ile okur; Firebase ilk kullanımda yüklenir.
 *   off      Firebase ayarı yok (çevrimdışı derleme)
 *   loading  Firebase yükleniyor / oturum bilgisi bekleniyor
 *   out      giriş yapılmamış
 *   in       giriş yapılmış; nick: undefined = okunuyor, null = henüz takma ad seçilmemiş
 */
import { useEffect, useSyncExternalStore } from "react";
import { onlineEnabled } from "./config";

export type AuthState =
  | { status: "off" | "loading" | "out"; uid?: undefined; nick?: undefined; error?: string }
  | { status: "in"; uid: string; nick: string | null | undefined; error?: string };

export const backend = () => import("./backend");

let state: AuthState = { status: onlineEnabled ? "loading" : "off" };
const subs = new Set<() => void>();
function set(next: AuthState) {
  state = next;
  subs.forEach((f) => f());
}

let started = false;
function start() {
  if (started || !onlineEnabled) return;
  started = true;
  backend()
    .then((b) =>
      b.watchUser((u) => {
        if (!u) return set({ status: "out" });
        set({ status: "in", uid: u.uid, nick: undefined });
        b.loadNick(u.uid)
          .then((nick) => state.uid === u.uid && set({ status: "in", uid: u.uid, nick }))
          .catch(() => state.uid === u.uid && set({ status: "in", uid: u.uid, nick: undefined, error: "Profil okunamadı." }));
      }),
    )
    .catch(() => set({ status: "out", error: "Bağlantı kurulamadı." }));
}

export function useAuth(): AuthState {
  useEffect(start, []);
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
}

export async function signIn() {
  // Önceki denemenin hatası yeni denemede görünmesin
  if (state.error) set({ ...state, error: undefined } as AuthState);
  try {
    await (await backend()).googleSignIn();
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    // Kullanıcı pencereyi kapattıysa hata gösterme
    if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
      set({ ...state, error: "Giriş yapılamadı. Tekrar dene." } as AuthState);
    }
  }
}

export async function signOutNow() {
  await (await backend()).googleSignOut();
}

export type DeleteResult = "ok" | "cancelled" | "error";

/** Hesabı ve sunucudaki tüm skor verisini siler (bkz. backend.deleteAccount). Başarılıysa oturum kapanır. */
export async function deleteAccountNow(): Promise<DeleteResult> {
  try {
    await (await backend()).deleteAccount();
    return "ok";
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || code === "auth/user-cancelled"
      ? "cancelled"
      : "error";
  }
}

/** Takma ad seçildikten sonra durumu günceller. */
export function nickChosen(uid: string, nick: string) {
  if (state.uid === uid) set({ status: "in", uid, nick });
}
