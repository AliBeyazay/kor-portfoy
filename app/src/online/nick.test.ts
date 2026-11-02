import { describe, expect, it } from "vitest";
import { cleanNick, nickKey, safeGameKey, validNick } from "./nick";

describe("takma ad", () => {
  it("geçerli adları kabul eder", () => {
    for (const n of ["Ali", "Oyuncu 42", "Şükrü_Çağ", "ığdır", "abcdefghijklmnop"]) expect(validNick(n)).toBe(true);
  });

  it("geçersiz adları reddeder", () => {
    for (const n of ["", "ab", "abcdefghijklmnopq", " Ali", "Ali ", "Ali  Veli", "a/b", "<b>", "ali.veli", "😀😀😀"]) expect(validNick(n)).toBe(false);
  });

  it("boşlukları temizler", () => {
    expect(cleanNick("  Ali   Veli ")).toBe("Ali Veli");
    expect(validNick(cleanNick("  Ali   Veli "))).toBe(true);
  });

  it("anahtar büyük/küçük harf ve boşluğa duyarsız", () => {
    expect(nickKey("ALİ Veli")).toBe(nickKey("ali_veli"));
    expect(nickKey("IŞIK")).toBe("ışık");
  });

  it("oyun anahtarı belge kimliğine uygun", () => {
    expect(safeGameKey("S-0042.abcD12")).toBe("S-0042.abcD12");
    expect(safeGameKey("mp/S-1.x y")).toBe("mp_S-1.x_y");
    expect(safeGameKey("x".repeat(100))).toHaveLength(64);
  });
});
