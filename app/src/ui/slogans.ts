import { t } from "../i18n";

/**
 * Tur sonu sloganları (parodi): tur bitince Başkan'ın sözünün yerine çıkan kısa nara.
 * Piyasayı yendiysen övünür, geride kaldıysan bahane bulur.
 */
function pools() {
  return {
    win: [
      t("Amerika'yı yeniden büyük yap!"),
      t("Önce Amerika!"),
      t("Kazanmaktan sıkılacaksınız!"),
      t("Kimse benden iyi yatırım yapamaz. Kimse!"),
      t("Muhteşem bir tur. Belki de tarihin en iyisi!"),
      t("Amerika kazanıyor, hem de büyük kazanıyor!"),
    ],
    lose: [
      t("Sahte haber! Piyasa hileli!"),
      t("Bu tur sayılmaz, çok haksızlık!"),
      t("Suç benim değil, Fed'in!"),
      t("Geri döneceğiz, hem de güçlü!"),
      t("Çok yakında yine kazanacağız. İnanın bana!"),
      t("Kimse benim kadar güzel kaybedemez!"),
    ],
  };
}

/** Aynı oyun ve turda hep aynı slogan (sayfa yenilense de değişmez). */
export function roundSlogan(gameId: string, round: number, won: boolean): string {
  const list = pools()[won ? "win" : "lose"];
  let h = round * 31;
  for (const c of gameId) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
