/**
 * Firebase ayarları derleme anında ortam değişkenlerinden gelir (bkz. README "Skor tablosu").
 * Bunlar istemciye açık anahtarlardır; güvenliği firestore.rules sağlar.
 * Ayar yoksa oyun eskisi gibi çevrimdışı çalışır: giriş ve skor gönderme gizlenir.
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const onlineEnabled = Object.values(firebaseConfig).every((v) => typeof v === "string" && v.length > 0);
