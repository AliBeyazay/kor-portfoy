/**
 * Firebase'e dokunan tüm kod burada. Bu modül yalnızca dinamik import ile yüklenir
 * (bkz. auth.ts), böylece Firebase oyunun ilk yüklemesine eklenmez.
 *
 * Firestore düzeni (kurallar: firestore.rules):
 *   users/{uid}            { nick, key, createdAt }          takma ad, bir kez seçilir
 *   nicknames/{key}        { uid }                           takma ad benzersizliği
 *   games/{uid}_{gameKey}  { uid, gameKey, mode, score, at } her oyun bir kez sayılır
 *   leaderboard/{uid}      { nick, best, mode, gameKey, last, games, at }  kişi başı en iyi skor
 * Oyuncu hesabını silerse dördü de silinir (deleteAccount).
 */
import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  deleteUser,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getCount,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore/lite";
import { firebaseConfig } from "./config";
import { nickKey } from "./nick";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export type ScoreMode = "tek" | "mp";
export type BoardRow = { uid: string; nick: string; best: number; mode: ScoreMode; games: number };

export function watchUser(cb: (u: User | null) => void) {
  // Açılır pencere engellenip yönlendirmeyle girildiyse sonucu işle (hata olursa sessizce çıkışta kalır)
  getRedirectResult(auth).catch(() => undefined);
  return onAuthStateChanged(auth, cb);
}

function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

export async function googleSignIn() {
  const provider = googleProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw e;
  }
}

export const googleSignOut = () => signOut(auth);

/** Firebase, hesap silmek için son birkaç dakika içinde giriş yapılmış olmasını ister. */
const RECENT_SIGN_IN_MS = 4 * 60_000;

/**
 * Hesabı ve oyuncunun sunucudaki tüm verisini siler: oyun kayıtları, tablo satırı,
 * takma ad ve Google girişi. Google hesabının kendisine dokunulmaz. Düğmeye basınca
 * çağrılmalı: gerekirse yeniden doğrulama penceresi açılır (tıklama olmadan engellenir).
 */
export async function deleteAccount(): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw Object.assign(new Error("no user"), { code: "auth/no-current-user" });
  const signedInAt = Date.parse(u.metadata.lastSignInTime ?? "");
  if (!(Date.now() - signedInAt < RECENT_SIGN_IN_MS)) await reauthenticateWithPopup(u, googleProvider());

  const uid = u.uid;
  const refs: DocumentReference[] = (await getDocs(query(collection(db, "games"), where("uid", "==", uid)))).docs.map((d) => d.ref);
  refs.push(doc(db, "leaderboard", uid));
  const profile = await getDoc(doc(db, "users", uid));
  if (profile.exists()) refs.push(doc(db, "nicknames", profile.data().key as string), profile.ref);
  // Firestore bir yazma grubunda en çok 500 işlem kabul eder
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }

  try {
    await deleteUser(u);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/requires-recent-login") throw e;
    await reauthenticateWithPopup(u, googleProvider());
    await deleteUser(u);
  }
}

export async function loadNick(uid: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data().nick as string) : null;
}

export type ClaimResult = { status: "ok"; nick: string } | { status: "taken" };

/**
 * Takma adı ayırır. "taken": başkası almış. Kullanıcının zaten bir adı varsa (ör. başka
 * cihazda seçmişse) değişmez; dönen `nick` her zaman kayıtlı addır.
 */
export async function claimNick(uid: string, nick: string): Promise<ClaimResult> {
  const key = nickKey(nick);
  return runTransaction(db, async (tx): Promise<ClaimResult> => {
    const nickRef = doc(db, "nicknames", key);
    const userRef = doc(db, "users", uid);
    const [n, u] = [await tx.get(nickRef), await tx.get(userRef)];
    if (u.exists()) return { status: "ok", nick: u.data().nick as string };
    if (n.exists() && n.data().uid !== uid) return { status: "taken" };
    tx.set(nickRef, { uid });
    tx.set(userRef, { nick, key, createdAt: serverTimestamp() });
    return { status: "ok", nick };
  });
}

export type SubmitResult = { status: "best" | "saved" | "already"; best: number; rank: number };

/** Oyunu kaydeder; kişinin en iyi skoruysa tabloyu günceller. Aynı oyun ikinci kez sayılmaz. */
export async function submitScore(uid: string, nick: string, gameKey: string, mode: ScoreMode, score: number): Promise<SubmitResult> {
  const gameRef = doc(db, "games", `${uid}_${gameKey}`);
  const rowRef = doc(db, "leaderboard", uid);
  const out = await runTransaction(db, async (tx) => {
    const [g, row] = [await tx.get(gameRef), await tx.get(rowRef)];
    const old = row.exists() ? row.data() : null;
    if (g.exists()) return { status: "already" as const, best: (old?.best as number) ?? score };
    tx.set(gameRef, { uid, gameKey, mode, score, at: serverTimestamp() });
    const isBest = !old || score > (old.best as number);
    tx.set(rowRef, {
      nick,
      best: isBest ? score : old.best,
      mode: isBest ? mode : old.mode,
      gameKey: isBest ? gameKey : old.gameKey,
      last: gameKey,
      games: (old ? (old.games as number) : 0) + 1,
      at: serverTimestamp(),
    });
    return { status: isBest ? ("best" as const) : ("saved" as const), best: isBest ? score : (old.best as number) };
  });
  return { ...out, rank: await rankOf(out.best) };
}

/** Bu skordan yüksek kaç kişi var + 1. */
export async function rankOf(best: number): Promise<number> {
  const snap = await getCount(query(collection(db, "leaderboard"), where("best", ">", best)));
  return snap.data().count + 1;
}

export async function topScores(n = 50): Promise<BoardRow[]> {
  const snap = await getDocs(query(collection(db, "leaderboard"), orderBy("best", "desc"), limit(n)));
  return snap.docs.map((d) => {
    const x = d.data();
    return { uid: d.id, nick: x.nick as string, best: x.best as number, mode: x.mode as ScoreMode, games: (x.games as number) ?? 1 };
  });
}

export async function myRow(uid: string): Promise<BoardRow | null> {
  const snap = await getDoc(doc(db, "leaderboard", uid));
  if (!snap.exists()) return null;
  const x = snap.data();
  return { uid, nick: x.nick as string, best: x.best as number, mode: x.mode as ScoreMode, games: (x.games as number) ?? 1 };
}
