/**
 * Çevrimiçi parçalar: Google ile giriş, takma ad seçimi, skor gönderme ve skor tablosu sayfası.
 * Firebase ayarı yoksa (onlineEnabled=false) giriş/gönderme gizlenir, tablo sayfası bunu söyler.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { backend, nickChosen, signIn, signOutNow, useAuth } from "../online/auth";
import type { BoardRow, ScoreMode, SubmitResult } from "../online/backend";
import { cleanNick, NICK_MAX, safeGameKey, validNick } from "../online/nick";
import { sanitizePlayerName } from "../multiplayer/protocol";
import { storage } from "../storage/local";
import { enterKeyGate, useEnterKey } from "./pixel";
import { sfx } from "./sound";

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
            <GoogleG /> GİRİŞ YAP
          </button>
        )}
        {a.status === "in" &&
          (a.nick === null ? (
            <button className="chip on" onClick={() => setNickOpen(true)}>
              TAKMA AD SEÇ
            </button>
          ) : (
            <>
              <span className="nick">👤 {a.nick ?? "…"}</span>
              <button className="chip" onClick={() => void signOutNow()}>
                ÇIKIŞ
              </button>
            </>
          ))}
      </div>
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
      if (r === "taken") {
        setMsg("Bu takma ad alınmış, başka bir tane dene.");
      } else {
        sfx.good();
        nickChosen(uid, clean);
        onClose();
      }
    } catch {
      setMsg("Kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="overlay settings-overlay" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <h2 className="h2">TAKMA AD SEÇ</h2>
        <p className="small" style={{ margin: "2px 0 6px" }}>
          Skor tablosunda bu ad görünür. Gerçek adın ve e-postan gösterilmez. Sonradan değiştirilemez.
        </p>
        <input
          className="text-input"
          value={nick}
          maxLength={NICK_MAX + 4}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder="ör. BorsaKurdu"
          onChange={(e) => setNick(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
        />
        <p className={`small ${msg ? "down" : "muted"}`} style={{ margin: "4px 0 6px", minHeight: "1.2em" }}>
          {msg || "3–16 karakter: harf, rakam, _ ve tek boşluk."}
        </p>
        <button className="btn" disabled={!ok || busy} onClick={() => void save()}>
          {busy ? "KAYDEDİLİYOR…" : "✔ KAYDET"}
        </button>
        <button className="btn secondary" onClick={onClose}>
          VAZGEÇ
        </button>
      </div>
    </div>,
    document.body,
  );
}

type SendState = { kind: "idle" } | { kind: "sending" } | { kind: "done"; r: SubmitResult } | { kind: "error" };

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
    if (a.status !== "in" || !a.nick || tried.current === a.uid) return;
    tried.current = a.uid;
    void submit(a.uid, a.nick);
  }, [a.status, a.uid, a.nick]);

  if (a.status === "off") return null;
  const board = (
    <a className="chip" href="?skor">
      🏆 TABLO
    </a>
  );
  let body: React.ReactNode;
  if (a.status === "loading" || (a.status === "in" && a.nick === undefined && !a.error)) {
    body = <span className="muted">Skor tablosu…</span>;
  } else if (a.status === "out") {
    body = (
      <button className="chip on" onClick={() => void signIn()}>
        <GoogleG /> İLE GİRİŞ YAP, SKORUNU KAYDET
      </button>
    );
  } else if (a.status === "in" && a.nick === null) {
    body = (
      <button className="chip on" onClick={() => setNickOpen(true)}>
        TAKMA AD SEÇ, SKORUNU KAYDET
      </button>
    );
  } else if (send.kind === "error" || (a.status === "in" && a.nick === undefined)) {
    body = (
      <>
        <span className="down">Gönderilemedi.</span>
        {a.status === "in" && a.nick && (
          <button className="chip" onClick={() => void submit(a.uid, a.nick!)}>
            TEKRAR
          </button>
        )}
      </>
    );
  } else if (send.kind !== "done") {
    body = <span className="muted blink">Skor gönderiliyor…</span>;
  } else {
    const r = send.r;
    body = (
      <span className={r.status === "best" ? "up" : ""}>
        {r.status === "best" && `✔ YENİ REKORUN! #${r.rank}`}
        {r.status === "saved" && `✔ Kaydedildi · en iyin ${r.best} · #${r.rank}`}
        {r.status === "already" && `Bu oyun zaten kayıtlı · #${r.rank}`}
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
        🏆 SKOR TABLOSU
      </div>
      {enabled && <AccountChip />}
      <div className="panel grow board-panel">
        {!enabled && <p className="center small" style={{ margin: "auto 0" }}>Skor tablosu henüz çevrimiçi değil.</p>}
        {enabled && board.kind === "loading" && <p className="center blink" style={{ margin: "auto 0" }}>YÜKLENİYOR...</p>}
        {enabled && board.kind === "error" && (
          <div className="center" style={{ margin: "auto 0" }}>
            <p className="down small">Tablo yüklenemedi.</p>
            <button className="chip" onClick={() => setReload((x) => x + 1)}>
              TEKRAR DENE
            </button>
          </div>
        )}
        {enabled && board.kind === "ok" && board.rows.length === 0 && (
          <p className="center small" style={{ margin: "auto 0" }}>Henüz skor yok. İlk sen ol!</p>
        )}
        {enabled && board.kind === "ok" && board.rows.length > 0 && (
          <div className="board">
            <span className="th">#</span>
            <span className="th">OYUNCU</span>
            <span className="th">MOD</span>
            <span className="th v">SKOR</span>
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
        Kişi başı en iyi skor · 100 = benchmark kadar · her oyun bir kez sayılır
      </p>
      <button className="btn secondary" onClick={onMenu}>
        MENÜ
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
      <span className={`mode ${r.mode}`}>{r.mode === "mp" ? "MP" : "TEK"}</span>
      <span className={`v ${c} ${r.best > 100 ? "up" : ""}`}>{r.best}</span>
    </>
  );
}
