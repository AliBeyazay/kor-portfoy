/**
 * Çevrimiçi parçalar: Google ile giriş, takma ad seçimi, skor gönderme ve skor tablosu sayfası.
 * Firebase ayarı yoksa (onlineEnabled=false) giriş/gönderme gizlenir, tablo sayfası bunu söyler.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { backend, deleteAccountNow, nickChosen, signIn, signOutNow, useAuth } from "../online/auth";
import type { BoardRow, ScoreMode, SubmitResult } from "../online/backend";
import { cleanNick, NICK_MAX, safeGameKey, validNick } from "../online/nick";
import { sanitizePlayerName } from "../multiplayer/protocol";
import { storage } from "../storage/local";
import { enterKeyGate, useEnterKey } from "./pixel";
import { sfx } from "./sound";
import { t } from "../i18n";

const MEDALS = ["🥇", "🥈", "🥉"];

function GoogleG() {
  return <span className="g-mark" aria-hidden>G</span>;
}

/** Menüdeki hesap düğmesi: giriş yap / takma ad · çıkış. */
export function AccountChip() {
  const a = useAuth();
  const [nickOpen, setNickOpen] = useState(false);
  if (a.status === "off") return null;
  return (
    <>
      <div className="account-chip">
        {a.status === "loading" && <span className="muted">…</span>}
        {a.status === "out" && (
          <button className="chip" onClick={() => void signIn()}>
            <GoogleG /> {t("GİRİŞ YAP")}
          </button>
        )}
        {a.status === "in" &&
          (a.nick === null ? (
            <button className="chip on" onClick={() => setNickOpen(true)}>
              {t("TAKMA AD SEÇ")}
            </button>
          ) : (
            <>
              <span className="nick">👤 {a.nick ?? "…"}</span>
              <button className="chip" onClick={() => void signOutNow()}>
                {t("ÇIKIŞ")}
              </button>
            </>
          ))}
      </div>
      {/* Giriş ya da profil hatası sessiz kalmasın */}
      {a.error && <div className="account-error">{t(a.error)}</div>}
      {a.status === "in" && a.nick === null && nickOpen && <NickOverlay uid={a.uid} onClose={() => setNickOpen(false)} />}
    </>
  );
}

/** İlk girişte takma ad seçtiren pencere. Tabloda yalnızca bu ad görünür. */
export function NickOverlay({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [nick, setNick] = useState(() => {
    const saved = sanitizePlayerName(storage.loadName());
    return validNick(saved) ? saved : "";
  });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const clean = cleanNick(nick);
  const ok = validNick(clean);

  useEffect(() => {
    enterKeyGate.blocked++;
    return () => {
      enterKeyGate.blocked--;
    };
  }, []);

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await (await backend()).claimNick(uid, clean);
      if (r.status === "taken") {
        setMsg(t("Bu takma ad alınmış, başka bir tane dene."));
      } else {
        sfx.good();
        // Kayıtlı ad esas alınır (başka cihazda daha önce seçilmiş olabilir)
        nickChosen(uid, r.nick);
        onClose();
      }
    } catch {
      setMsg(t("Kaydedilemedi. Bağlantını kontrol edip tekrar dene."));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="overlay settings-overlay" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <h2 className="h2">{t("TAKMA AD SEÇ")}</h2>
        <p className="small" style={{ margin: "2px 0 6px" }}>
          {t("Skor tablosunda bu ad görünür. Gerçek adın ve e-postan gösterilmez. Sonradan değiştirilemez.")}
        </p>
        <input
          className="text-input"
          value={nick}
          maxLength={NICK_MAX + 4}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder={t("ör. BorsaKurdu")}
          onChange={(e) => setNick(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
        />
        <p className={`small ${msg ? "down" : "muted"}`} style={{ margin: "4px 0 6px", minHeight: "1.2em" }}>
          {msg || t("3–16 karakter: harf, rakam, _ ve tek boşluk.")}
        </p>
        <button className="btn" disabled={!ok || busy} onClick={() => void save()}>
          {busy ? t("KAYDEDİLİYOR…") : `✔ ${t("KAYDET")}`}
        </button>
        <button className="btn secondary" onClick={onClose}>
          {t("VAZGEÇ")}
        </button>
      </div>
    </div>,
    document.body,
  );
}

type DelState = "ask" | "busy" | "error";

/** Hesap silme onayı. Google Play, hesap açılabilen uygulamalarda uygulama içinden silmeyi şart koşar. */
function DeleteAccountOverlay({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => void }) {
  const [st, setSt] = useState<DelState>("ask");
  useEffect(() => {
    enterKeyGate.blocked++;
    return () => {
      enterKeyGate.blocked--;
    };
  }, []);
  const run = async () => {
    setSt("busy");
    const r = await deleteAccountNow();
    if (r === "ok") onDeleted();
    else setSt(r === "cancelled" ? "ask" : "error");
  };
  return createPortal(
    <div className="overlay settings-overlay" onClick={() => st !== "busy" && onClose()}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <h2 className="h2">{t("HESABI SİL")}</h2>
        <p className="small" style={{ margin: "4px 0" }}>
          {t("Takma adın, tablodaki skorun ve kayıtlı oyunların sunucudan silinir. Bu geri alınamaz. Google hesabın etkilenmez.")}
        </p>
        <p className={`small ${st === "error" ? "down" : "muted"}`} style={{ margin: "4px 0 6px", minHeight: "1.2em" }}>
          {st === "error"
            ? t("Silinemedi. Bağlantını kontrol edip tekrar dene.")
            : t("Gerekirse Google seni bir kez daha doğrular.")}
        </p>
        <button className="btn red" disabled={st === "busy"} onClick={() => void run()}>
          {st === "busy" ? t("SİLİNİYOR…") : t("EVET, HESABIMI SİL")}
        </button>
        <button className="btn secondary" disabled={st === "busy"} onClick={onClose}>
          {t("VAZGEÇ")}
        </button>
      </div>
    </div>,
    document.body,
  );
}

type SendState = { kind: "idle" } | { kind: "sending" } | { kind: "done"; r: SubmitResult } | { kind: "error" };

/** Skorlar yalnızca yayın sürümünden gönderilir: geliştirme/test oyunları gerçek tabloya yazmasın. */
const CAN_SUBMIT = import.meta.env.PROD;

/**
 * Sonuç ekranındaki skor tablosu satırı. Girişliyse skoru kendiliğinden gönderir;
 * değilse giriş düğmesi gösterir. Aynı oyun sunucuda yalnızca bir kez sayılır.
 */
export function ScoreSubmit({ gameKey, mode, score }: { gameKey: string; mode: ScoreMode; score: number }) {
  const a = useAuth();
  const [send, setSend] = useState<SendState>({ kind: "idle" });
  const [nickOpen, setNickOpen] = useState(false);
  const tried = useRef("");
  const key = safeGameKey(gameKey);

  const submit = async (uid: string, nick: string) => {
    setSend({ kind: "sending" });
    try {
      const r = await (await backend()).submitScore(uid, nick, key, mode, score);
      setSend({ kind: "done", r });
      if (r.status === "best") sfx.good();
    } catch {
      setSend({ kind: "error" });
    }
  };

  useEffect(() => {
    if (!CAN_SUBMIT || a.status !== "in" || !a.nick || tried.current === a.uid) return;
    tried.current = a.uid;
    void submit(a.uid, a.nick);
  }, [a.status, a.uid, a.nick]);

  if (a.status === "off") return null;
  const board = (
    <a className="chip" href="?skor">
      🏆 {t("TABLO")}
    </a>
  );
  let body: React.ReactNode;
  if (a.status === "loading" || (a.status === "in" && a.nick === undefined && !a.error)) {
    body = <span className="muted">{t("Skor tablosu…")}</span>;
  } else if (a.status === "out") {
    body = a.error ? (
      <>
        <span className="down">{t(a.error)}</span>
        <button className="chip" onClick={() => void signIn()}>
          {t("TEKRAR")}
        </button>
      </>
    ) : (
      <button className="chip on" onClick={() => void signIn()}>
        <GoogleG /> {t("İLE GİRİŞ YAP, SKORUNU KAYDET")}
      </button>
    );
  } else if (!CAN_SUBMIT) {
    body = <span className="muted">{t("Geliştirme sürümü: skor gönderilmedi")}</span>;
  } else if (a.status === "in" && a.nick === null) {
    body = (
      <button className="chip on" onClick={() => setNickOpen(true)}>
        {t("TAKMA AD SEÇ, SKORUNU KAYDET")}
      </button>
    );
  } else if (send.kind === "error" || (a.status === "in" && a.nick === undefined)) {
    body = (
      <>
        <span className="down">{t("Gönderilemedi.")}</span>
        {a.status === "in" && a.nick && (
          <button className="chip" onClick={() => void submit(a.uid, a.nick!)}>
            {t("TEKRAR")}
          </button>
        )}
      </>
    );
  } else if (send.kind !== "done") {
    body = <span className="muted blink">{t("Skor gönderiliyor…")}</span>;
  } else {
    const r = send.r;
    body = (
      <span className={r.status === "best" ? "up" : ""}>
        {r.status === "best" && `✔ ${t("YENİ REKORUN!")} #${r.rank}`}
        {r.status === "saved" && `✔ ${t("Kaydedildi · en iyin {n}", { n: r.best })} · #${r.rank}`}
        {r.status === "already" && `${t("Bu oyun zaten kayıtlı")} · #${r.rank}`}
      </span>
    );
  }
  return (
    <div className="score-submit">
      <div className="msg">{body}</div>
      {board}
      {a.status === "in" && a.nick === null && nickOpen && <NickOverlay uid={a.uid} onClose={() => setNickOpen(false)} />}
    </div>
  );
}

type Board = { kind: "loading" } | { kind: "error" } | { kind: "ok"; rows: BoardRow[]; mine: (BoardRow & { rank: number }) | null };

/** Ayrı sayfa (?skor): en yüksek skorlar, kullanıcı adlarıyla. */
export function LeaderboardPage({ onMenu, enabled }: { onMenu: () => void; enabled: boolean }) {
  const a = useAuth();
  const [board, setBoard] = useState<Board>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [delOpen, setDelOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  useEnterKey(onMenu);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setBoard({ kind: "loading" });
    (async () => {
      const b = await backend();
      const rows = await b.topScores(50);
      let mine: (BoardRow & { rank: number }) | null = null;
      if (a.status === "in" && !rows.some((r) => r.uid === a.uid)) {
        const row = await b.myRow(a.uid);
        if (row) mine = { ...row, rank: await b.rankOf(row.best) };
      }
      if (alive) setBoard({ kind: "ok", rows, mine });
    })().catch(() => alive && setBoard({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [enabled, a.status, a.uid, reload]);

  const me = a.status === "in" ? a.uid : "";
  return (
    <div className="screen">
      <div className="title-sub" style={{ marginTop: 6 }}>
        🏆 {t("SKOR TABLOSU")}
      </div>
      {enabled && <AccountChip />}
      <div className="panel grow board-panel">
        {!enabled && <p className="center small" style={{ margin: "auto 0" }}>{t("Skor tablosu henüz çevrimiçi değil.")}</p>}
        {enabled && board.kind === "loading" && <p className="center blink" style={{ margin: "auto 0" }}>{t("YÜKLENİYOR...")}</p>}
        {enabled && board.kind === "error" && (
          <div className="center" style={{ margin: "auto 0" }}>
            <p className="down small">{t("Tablo yüklenemedi.")}</p>
            <button className="chip" onClick={() => setReload((x) => x + 1)}>
              {t("TEKRAR DENE")}
            </button>
          </div>
        )}
        {enabled && board.kind === "ok" && board.rows.length === 0 && (
          <p className="center small" style={{ margin: "auto 0" }}>{t("Henüz skor yok. İlk sen ol!")}</p>
        )}
        {enabled && board.kind === "ok" && board.rows.length > 0 && (
          <div className="board">
            <span className="th">#</span>
            <span className="th">{t("OYUNCU")}</span>
            <span className="th">{t("MOD")}</span>
            <span className="th v">{t("SKOR")}</span>
            {board.rows.map((r, i) => (
              <BoardLine key={r.uid} rank={i + 1} r={r} me={r.uid === me} />
            ))}
            {board.mine && (
              <>
                <span className="sep">⋯</span>
                <BoardLine rank={board.mine.rank} r={board.mine} me />
              </>
            )}
          </div>
        )}
      </div>
      <p className="center small muted" style={{ margin: 0 }}>
        {t("Kişi başı en iyi skor · 100 = piyasa kadar · her oyun bir kez sayılır")}
      </p>
      <p className="center small legal-links" style={{ margin: 0 }}>
        {deleted && <span className="up">✔ {t("Hesabın silindi.")} · </span>}
        <a href="gizlilik.html">{t("Gizlilik")}</a>
        {a.status === "in" && (
          <>
            {" · "}
            <button className="link-btn" onClick={() => setDelOpen(true)}>
              {t("Hesabı sil")}
            </button>
          </>
        )}
      </p>
      {delOpen && (
        <DeleteAccountOverlay
          onClose={() => setDelOpen(false)}
          onDeleted={() => {
            setDelOpen(false);
            setDeleted(true);
            setReload((x) => x + 1);
          }}
        />
      )}
      <button className="btn secondary" onClick={onMenu}>
        {t("MENÜ")}
      </button>
    </div>
  );
}

function BoardLine({ rank, r, me }: { rank: number; r: BoardRow; me: boolean }) {
  const c = me ? "me" : "";
  return (
    <>
      <span className={c}>{MEDALS[rank - 1] ?? `${rank}.`}</span>
      <span className={`name ${c}`}>{r.nick}</span>
      <span className={`mode ${r.mode}`}>{r.mode === "mp" ? "MP" : t("TEK")}</span>
      <span className={`v ${c} ${r.best > 100 ? "up" : ""}`}>{r.best}</span>
    </>
  );
}
