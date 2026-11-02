/**
 * Oyun içi ayarlar: sağ üstteki ⚙ düğmesi bir panel açar. Panelde ses efektleri açılıp
 * kapatılır, kurallar okunur ve oyundan çıkılır (çıkış onay ister).
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { enterKeyGate } from "./pixel";
import { sfx, useSoundEnabled } from "./sound";
import { VersionLine } from "./version";

/** Oyunun kuralları (ana menüdeki "Nasıl oynanır" ve ayarlar paneli kullanır). */
export function RulesList() {
  return (
    <ul className="menu small">
      <li>7–8 varlık var, her biri farklı türden: BIST (Borsa İstanbul), ABD Borsası, Altın, ABD Tahvil, Kripto Para, Döviz, Petrol, Emtia (tarım/gıda).</li>
      <li>Türleri görürsün; tam olarak hangi varlık olduğu ve hangi tarihler olduğu oyun sonunda açıklanır.</li>
      <li>100.000 sanal TL'yi varlıklar ve nakit arasında %5'lik adımlarla dağıt.</li>
      <li>Oyun, göreve başlayan Başkan'ın (parodi) açılış konuşmasıyla başlar.</li>
      <li>16 tur oynanır, her tur 5 işlem günü ilerler. Her turda yeniden dağıtabilirsin.</li>
      <li>Her tur sonunda Başkan Trump (parodi) bir açıklama yapar; piyasalar sonraki turda buna tepki verir. Ana etki budur; oyunda gerçek veriden önce gelir.</li>
      <li>Açıklamanın yanında kurgusal dünya ekonomi haberleri çıkar. Etkileri daha küçüktür ama yön gösterir.</li>
      <li>Her alım satımda komisyon ve kayma (slippage) ödersin. Nakit faiz kazanır.</li>
      <li>Skor ham getiri değil: risk ayarlı, eşit ağırlıklı benchmark'a göre. 100 = benchmark kadar.</li>
      <li>Google ile giriş yapıp takma ad seçersen skorun SKOR TABLOSU'na girer (kişi başı en iyi skor; her oyun bir kez sayılır). Giriş zorunlu değil.</li>
      <li>Multiplayer'da biri oda kurar, diğerleri MULTİPLAYER'a girip 4 harfli kodu yazar. Herkes aynı piyasayı ve aynı açıklamaları görür; her tur süreli.</li>
    </ul>
  );
}

type View = "main" | "rules" | "exit";

export function GameMenu({
  onExit,
  exitLabel = "OYUNDAN ÇIK",
  exitQuestion = "Oyundan çıkmak istiyor musun? İlerlemen kaydedildi; menüdeki DEVAM ET ile kaldığın yerden dönebilirsin.",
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
        aria-label="Ayarlar"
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
                <h2 className="h2">AYARLAR</h2>
                <button
                  className={`btn ${sound ? "" : "secondary"}`}
                  role="switch"
                  aria-checked={sound}
                  data-silent
                  onClick={() => setSound(!sound)}
                >
                  {sound ? "🔊 SES EFEKTLERİ: AÇIK" : "🔇 SES EFEKTLERİ: KAPALI"}
                </button>
                <button className="btn secondary" onClick={() => setView("rules")}>
                  📜 KURALLAR
                </button>
                <button className="btn red" onClick={() => setView("exit")}>
                  🚪 {exitLabel}
                </button>
                <button className="btn secondary" data-silent onClick={() => show(null)}>
                  ▶ OYUNA DÖN
                </button>
                <VersionLine />
              </>
            )}
            {view === "rules" && (
              <>
                <h2 className="h2">KURALLAR</h2>
                <div className="grow">
                  <RulesList />
                </div>
                <button className="btn secondary" onClick={() => setView("main")}>
                  ◀ GERİ
                </button>
              </>
            )}
            {view === "exit" && (
              <>
                <h2 className="h2">{exitLabel}</h2>
                <p className="small" style={{ margin: "8px 0" }}>
                  {exitQuestion}
                </p>
                <button className="btn red" onClick={onExit}>
                  EVET, ÇIK
                </button>
                <button className="btn secondary" onClick={() => setView("main")}>
                  VAZGEÇ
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
