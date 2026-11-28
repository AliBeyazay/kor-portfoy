/**
 * Oyun içi ayarlar: sağ üstteki ⚙ düğmesi bir panel açar. Panelde ses efektleri açılıp
 * kapatılır, dil seçilir, kurallar okunur ve oyundan çıkılır (çıkış onay ister).
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getLang, LANGS, setLang, t } from "../i18n";
import { enterKeyGate } from "./pixel";
import { sfx, useSoundEnabled } from "./sound";
import { VersionLine } from "./version";

/** Oyunun kuralları (ana menüdeki "Nasıl oynanır" ve ayarlar paneli kullanır). */
export function RulesList() {
  return (
    <ul className="menu small">
      <li>{t("7–8 varlık var, her biri farklı türden: BIST (Borsa İstanbul), ABD Borsası, Altın, ABD Tahvil, Kripto Para, Döviz, Petrol, Emtia (tarım/gıda).")}</li>
      <li>{t("Varlıkları türleriyle görürsün: ABD Borsası, Altın, Kripto Para gibi.")}</li>
      <li>{t("100.000 sanal TL'yi varlıklar ve nakit arasında %5'lik adımlarla dağıt.")}</li>
      <li>{t("Oyun, göreve başlayan Başkan'ın (parodi) açılış konuşmasıyla başlar.")}</li>
      <li>{t("16 tur oynanır, her tur 5 işlem günü ilerler. Her turda yeniden dağıtabilirsin.")}</li>
      <li>{t("Her tur sonunda Başkan Trump (parodi) bir açıklama yapar; sonraki turda fiyatlar hep söylediği yönde gider. Adı geçmeyen varlıklar aşağı yukarı nakit faizi kadar kazanır.")}</li>
      <li>{t("Açıklamanın yanında kurgusal dünya ekonomi haberleri çıkar. Etkileri daha küçüktür ama yön gösterir.")}</li>
      <li>{t("Her alım satımda komisyon ve kayma (slippage) ödersin. Nakit faiz kazanır.")}</li>
      <li>{t("Skor ham getiri değil: risk ayarlı, piyasa ortalamasına göre (ilk gün her varlığa eşit pay, sonra hiç dokunulmayan portföy). 100 = piyasa kadar.")}</li>
      <li>{t("Google ile giriş yapıp takma ad seçersen skorun SKOR TABLOSU'na girer (kişi başı en iyi skor; her oyun bir kez sayılır). Giriş zorunlu değil.")}</li>
      <li>{t("Multiplayer'da biri oda kurar, diğerleri MULTİPLAYER'a girip 4 harfli kodu yazar. Herkes aynı piyasayı ve aynı açıklamaları görür; her tur süreli.")}</li>
    </ul>
  );
}

/** TR / EN / 中文 seçimi. Seçim sayfayı yeniden yükler (bkz. i18n). */
export function LangSwitch({ disabled }: { disabled?: boolean }) {
  const cur = getLang();
  return (
    <div className="lang-switch" role="radiogroup" aria-label="Dil / Language / 语言">
      {LANGS.map((l) => (
        <button
          key={l.id}
          role="radio"
          aria-checked={cur === l.id}
          className={`chip ${cur === l.id ? "on" : ""}`}
          disabled={disabled}
          onClick={() => setLang(l.id)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

type View = "main" | "rules" | "exit";

export function GameMenu({
  onExit,
  exitLabel,
  exitQuestion,
  inline,
}: {
  onExit: () => void;
  exitLabel?: string;
  exitQuestion?: string;
  /** true: düğme bulunduğu yerde (ör. multiplayer şeridinde) durur; false: ekranın sağ üstünde sabit. */
  inline?: boolean;
}) {
  const [view, setView] = useState<View | null>(null);
  const [sound, setSound] = useSoundEnabled();
  const open = view !== null;
  const exitText = exitLabel ?? t("OYUNDAN ÇIK");
  const question =
    exitQuestion ?? t("Oyundan çıkmak istiyor musun? İlerlemen kaydedildi; menüdeki DEVAM ET ile kaldığın yerden dönebilirsin.");

  // Sabit düğme varken ekranın ilk satırı düğmenin altında kalmasın (bkz. retro.css .has-gear)
  useEffect(() => {
    if (inline) return;
    document.body.classList.add("has-gear");
    return () => document.body.classList.remove("has-gear");
  }, [inline]);

  // Panel açıkken ekranın Enter kısayolu (ör. ONAYLA) çalışmasın; Escape paneli kapatır
  useEffect(() => {
    if (!open) return;
    enterKeyGate.blocked++;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setView(null);
    window.addEventListener("keydown", esc);
    return () => {
      enterKeyGate.blocked--;
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const show = (v: View | null) => {
    sfx.open();
    setView(v);
  };

  return (
    <>
      <button
        className={`chip gear-btn ${inline ? "" : "floating"} ${open ? "hidden" : ""}`}
        aria-label={t("Ayarlar")}
        aria-expanded={open}
        data-silent
        onClick={() => show("main")}
      >
        ⚙
      </button>
      {open &&
        // Panel body'ye taşınır: düğme yapışkan bir şeritteyken (multiplayer) şeridin katmanına hapsolmasın
        createPortal(
        <div className="overlay settings-overlay" onClick={() => show(null)}>
          <div className={`panel ${view === "rules" ? "grow" : ""}`} onClick={(e) => e.stopPropagation()}>
            {view === "main" && (
              <>
                <h2 className="h2">{t("AYARLAR")}</h2>
                <button
                  className={`btn ${sound ? "" : "secondary"}`}
                  role="switch"
                  aria-checked={sound}
                  data-silent
                  onClick={() => setSound(!sound)}
                >
                  {sound ? `🔊 ${t("SES EFEKTLERİ: AÇIK")}` : `🔇 ${t("SES EFEKTLERİ: KAPALI")}`}
                </button>
                {/* Dil değişince sayfa yenilenir; multiplayer'da bu odadan düşürür, orada gösterilmez */}
                {!inline && (
                  <div className="settings-lang">
                    <span className="small muted">🌐</span>
                    <LangSwitch />
                  </div>
                )}
                <button className="btn secondary" onClick={() => setView("rules")}>
                  📜 {t("KURALLAR")}
                </button>
                <button className="btn red" onClick={() => setView("exit")}>
                  🚪 {exitText}
                </button>
                <button className="btn secondary" data-silent onClick={() => show(null)}>
                  ▶ {t("OYUNA DÖN")}
                </button>
                <VersionLine />
                <p className="center small legal-links" style={{ margin: 0 }}>
                  <a href="gizlilik.html">{t("Gizlilik")}</a>
                </p>
              </>
            )}
            {view === "rules" && (
              <>
                <h2 className="h2">{t("KURALLAR")}</h2>
                <div className="grow">
                  <RulesList />
                </div>
                <button className="btn secondary" onClick={() => setView("main")}>
                  ◀ {t("GERİ")}
                </button>
              </>
            )}
            {view === "exit" && (
              <>
                <h2 className="h2">{exitText}</h2>
                <p className="small" style={{ margin: "8px 0" }}>
                  {question}
                </p>
                <button className="btn red" onClick={onExit}>
                  {t("EVET, ÇIK")}
                </button>
                <button className="btn secondary" onClick={() => setView("main")}>
                  {t("VAZGEÇ")}
                </button>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
