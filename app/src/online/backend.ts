/**
 * Firebase'e dokunan tüm kod burada. Bu modül yalnızca dinamik import ile yüklenir
 * (bkz. auth.ts), böylece Firebase oyunun ilk yüklemesine eklenmez.
 *
 * Firestore düzeni (kurallar: firestore.rules):
 *   users/{uid}            { nick, key, createdAt }          takma ad, bir kez seçilir
 *   nicknames/{key}        { uid }                           takma ad benzersizliği
 *   games/{uid}_{gameKey}  { uid, gameKey, mode, score, at } her oyun bir kez sayılır
 *   leaderboard/{uid}      { nick, best, mode, gameKey, last, games, at }  kişi başı en iyi skor
 */
import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from "firebase/auth";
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

export async function googleSignIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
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

export async function loadNick(uid: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data().nick as string) : null;
}

/** Takma adı ayırır. "taken": başkası almış. */
export async function claimNick(uid: string, nick: string): Promise<"ok" | "taken"> {
  const key = nickKey(nick);
  return runTransaction(db, async (tx) => {
    const nickRef = doc(db, "nicknames", key);
    const userRef = doc(db, "users", uid);
    const [n, u] = [await tx.get(nickRef), await tx.get(userRef)];
    if (u.exists()) return "ok";
    if (n.exists() && n.data().uid !== uid) return "taken";
    tx.set(nickRef, { uid });
    tx.set(userRef, { nick, key, createdAt: serverTimestamp() });
    return "ok";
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
