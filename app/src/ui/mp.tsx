import { useEffect, useState } from "react";
import { computeScore, replayGame, shareText, trSignedPct, trTl, type GameConfig, type ScenarioFile } from "../engine";
import { MAX_PLAYERS, ROUND_SECONDS_OPTIONS, sanitizePlayerName } from "../multiplayer/protocol";
import { standings, type Standing } from "../multiplayer/standings";
import type { useMultiplayer } from "../multiplayer/useMultiplayer";
import { storage } from "../storage/local";
import { OWL, OWL_PAL, Sprite, useEnterKey } from "./pixel";
import { AllocateScreen, Disclaimer, NewsScreen, PlaybackScreen, ResultScreen } from "./screens";
import { useGameSetup } from "./useGameSetup";

type Mp = ReturnType<typeof useMultiplayer>;

function randomSeed(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function useNow(ms = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function inviteLink(code: string) {
  return `${window.location.origin}${window.location.pathname}?oda=${code}`;
}

/* =========================== GİRİŞ =========================== */

export function MpEntry({ mp, initialCode, onMenu }: { mp: Mp; initialCode: string; onMenu: () => void }) {
  const [name, setName] = useState(() => storage.loadName());
  const [code, setCode] = useState(initialCode);
  const validName = sanitizePlayerName(name).length > 0;
  const validCode = /^[A-HJ-NP-Z]{4}$/.test(code);
  const create = () => validName && mp.create(sanitizePlayerName(name));
  const join = () => validName && validCode && mp.join(code, sanitizePlayerName(name));
  useEnterKey(initialCode ? join : create);

  const busy = mp.status === "connecting";
  const input = { background: "#000", border: 0, boxShadow: "0 0 0 3px var(--frame)", padding: "6px 10px", width: "100%", fontSize: 24 };
  return (
    <div className="screen">
      <div className="title-sub" style={{ marginTop: 12 }}>
        ⚔ MULTİPLAYER
      </div>
      <p className="center small">Aynı piyasa, aynı başkan açıklamaları, süreli turlar. En yüksek risk ayarlı skor kazanır.</p>
      <div className="panel">
        <label className="small">
          Adın
          <input
            value={name}
            maxLength={16}
            onChange={(e) => {
              setName(e.target.value);
              storage.saveName(sanitizePlayerName(e.target.value));
            }}
            placeholder="Oyuncu"
            style={input}
          />
        </label>
      </div>
      <div className="panel">
        <h2 className="h2">ODA KUR</h2>
        <p className="small">Arkadaşlarına 4 harfli oda kodunu veya davet linkini gönder. Oyun boyunca bu sekmeyi açık tut.</p>
        <button className="btn" disabled={!validName || busy} onClick={create}>
          ▶ ODA KUR
        </button>
      </div>
      <div className="panel">
        <h2 className="h2">ODAYA KATIL</h2>
        <input
          value={code}
          maxLength={4}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
          placeholder="KOD"
          style={{ ...input, textAlign: "center", letterSpacing: 8, fontSize: 34, margin: "6px 0 12px" }}
        />
        <button className="btn secondary" disabled={!validName || !validCode || busy} onClick={join}>
          ▶ KATIL
        </button>
      </div>
      {busy && <p className="center blink">BAĞLANIYOR...</p>}
      {mp.error && <p className="center down">{mp.error}</p>}
      <button className="btn secondary" onClick={onMenu}>
        MENÜ
      </button>
      <p className="disclaimer">
        Bağlantı tarayıcıdan tarayıcıya kurulur (PeerJS). Bazı kurumsal veya mobil ağlarda bağlantı kurulamayabilir.
      </p>
    </div>
  );
}

/* =========================== LOBİ =========================== */

export function MpLobby({ mp, file, onMenu }: { mp: Mp; file: ScenarioFile; onMenu: () => void }) {
  const room = mp.room!;
  const isHost = room.hostId === mp.myId;
  const [secs, setSecs] = useState<number>(90);
  const [copied, setCopied] = useState(false);
  const online = room.players.filter((p) => p.connected).length;
  const canStart = isHost && online >= 2;

  const start = () => {
    if (!canStart) return;
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const s = file.scenarios[bytes[0] % file.scenarios.length];
    mp.start({ scenarioId: s.id, seed: randomSeed(), assetCount: s.assets.length, rounds: s.rounds, roundSeconds: secs });
  };
  useEnterKey(isHost ? start : null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Başkan Dedi Ki odama gel! Kod: ${room.code}\n${inviteLink(room.code)}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="screen">
      <div className="title-sub" style={{ marginTop: 12 }}>
        ODA KODU
      </div>
      <div className="score-num" style={{ letterSpacing: 10 }}>{room.code}</div>
      <div className="panel">
        <div className="share-box small" style={{ wordBreak: "break-all" }}>{inviteLink(room.code)}</div>
        <button className="btn" onClick={copy} style={{ marginTop: 12 }}>
          {copied ? "DAVET KOPYALANDI ✔" : "DAVET LİNKİNİ KOPYALA"}
        </button>
      </div>
      <div className="panel">
        <h2 className="h2">
          OYUNCULAR {room.players.length}/{MAX_PLAYERS}
        </h2>
        {room.players.map((p) => (
          <div key={p.id} className="btn-row" style={{ justifyContent: "space-between", padding: "4px 0" }}>
            <span>
              <span className={p.connected ? "up" : "muted"}>●</span> {p.name}
              {p.id === mp.myId && <span className="muted"> (sen)</span>}
            </span>
            {p.id === room.hostId && <span className="small" style={{ color: "var(--yellow)" }}>ODA SAHİBİ</span>}
          </div>
        ))}
      </div>
      {room.phase === "finished" && <p className="center small muted">Önceki oyun bitti. Oda sahibi yeni oyunu başlatabilir.</p>}
      {isHost ? (
        <div className="panel">
          <h2 className="h2">TUR SÜRESİ</h2>
          <div className="btn-row" style={{ flexWrap: "wrap", gap: 8, margin: "8px 0 12px" }}>
            {ROUND_SECONDS_OPTIONS.map((s) => (
              <button key={s} className={`chip ${secs === s ? "on" : ""}`} onClick={() => setSecs(s)}>
                {s} sn
              </button>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 0 }}>Süreye haber okuma ve animasyon da dahil. Süresinde karar vermeyen "değiştirmeden devam" sayılır.</p>
          <button className="btn red" disabled={!canStart} onClick={start}>
            ▶ OYUNU BAŞLAT
          </button>
          {!canStart && <p className="center small muted">Başlatmak için en az 2 oyuncu gerekli.</p>}
        </div>
      ) : (
        <p className="center blink">Oda sahibinin başlatması bekleniyor...</p>
      )}
      <button className="btn secondary" onClick={() => void mp.leave().then(onMenu)}>
        {isHost ? "ODAYI KAPAT" : "ODADAN ÇIK"}
      </button>
      {mp.error && <p className="center down">{mp.error}</p>}
    </div>
  );
}

/* =========================== OYUN ÜSTÜ ŞERİT =========================== */

function MpBar({ mp, remaining, onMenu }: { mp: Mp; remaining: number | null; onMenu: () => void }) {
  const room = mp.room!;
  const g = room.game!;
  const sent = g.submitted.length;
  const total = room.players.filter((p) => g.history[p.id]).length;
  const secs = remaining === null ? null : Math.ceil(remaining / 1000);
  const isHost = room.hostId === mp.myId;
  const leave = () => {
    const q = isHost ? "Odayı kapatırsan oyun herkes için biter. Emin misin?" : "Odadan çıkmak istediğine emin misin?";
    if (window.confirm(q)) {
      void mp.leave().then(onMenu);
    }
  };
  return (
    <div className="news-strip" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, borderColor: "var(--yellow)", position: "sticky", top: 0, zIndex: 10 }}>
      <span>
        <button className="chip" onClick={leave} style={{ fontSize: 15, padding: "2px 6px", marginRight: 6 }}>
          ÇIK
        </button>
        ODA <b style={{ color: "var(--yellow)" }}>{room.code}</b>
        {mp.status === "reconnecting" && <span className="down blink"> · yeniden bağlanıyor</span>}
      </span>
      {room.phase === "playing" ? (
        <span>
          {sent}/{total} gönderdi · <b style={{ color: secs !== null && secs <= 10 ? "var(--red)" : "var(--yellow)" }}>⏱ {secs ?? "-"} sn</b>
        </span>
      ) : (
        <span>OYUN BİTTİ</span>
      )}
    </div>
  );
}

/* =========================== SIRALAMA =========================== */

function Leaderboard({ rows, myId, title, final }: { rows: Standing[]; myId: string; title: string; final?: boolean }) {
  return (
    <div className="panel">
      <h2 className="h2">{title}</h2>
      <div className="stat-grid" style={{ gridTemplateColumns: "auto 1fr auto auto", marginTop: 6 }}>
        {rows.map((r, i) => (
          <Row key={r.id} rank={i + 1} r={r} me={r.id === myId} final={final} />
        ))}
      </div>
    </div>
  );
}

function Row({ rank, r, me, final }: { rank: number; r: Standing; me: boolean; final?: boolean }) {
  const style = me ? { color: "var(--yellow)" } : undefined;
  return (
    <>
      <span style={style}>{rank === 1 ? "👑" : `${rank}.`}</span>
      <span style={style}>
        {r.name}
        {!r.connected && <span className="muted small"> (çevrimdışı)</span>}
      </span>
      <span className={r.ret >= 0 ? "up" : "down"}>{trSignedPct(r.ret)}</span>
      <span className="v" style={style}>{final && r.score !== null ? r.score : trTl(r.value)}</span>
    </>
  );
}

/* =========================== OYUN =========================== */

export function MpGame({ mp, file, cfg, onMenu }: { mp: Mp; file: ScenarioFile; cfg: GameConfig; onMenu: () => void }) {
  const room = mp.room!;
  const g = room.game!;
  const me = mp.myId!;
  const real = file.scenarios.find((s) => s.id === g.scenarioId);
  if (!real) return <p className="center down">Senaryo bulunamadı (oyun sürümleri farklı olabilir).</p>;
  return <MpGameInner key={g.seed} mp={mp} file={file} cfg={cfg} onMenu={onMenu} real={real} me={me} />;
}

function MpGameInner({
  mp,
  file,
  cfg,
  onMenu,
  real,
  me,
}: {
  mp: Mp;
  file: ScenarioFile;
  cfg: GameConfig;
  onMenu: () => void;
  real: ScenarioFile["scenarios"][number];
  me: string;
}) {
  const room = mp.room!;
  const g = room.game!;
  const { scenario, shocks, comments, bench, shockAfter } = useGameSetup(real, g.seed, cfg);
  const completed = g.round;
  const myHist = g.history[me] ?? [];
  // Sonradan bağlanan (yeniden yükleyen) oyuncu geçmiş turları tekrar izlemez
  const [viewed, setViewed] = useState(() => completed);
  const [step, setStep] = useState<"playback" | "news">("playback");
  const now = useNow();
  const remaining = room.phase === "playing" ? Math.max(0, g.deadline - (now + mp.clockOffset)) : null;
  const header = <MpBar mp={mp} remaining={remaining} onMenu={onMenu} />;
  const isHost = room.hostId === me;

  const tableAt = (rounds: number) => standings(scenario, cfg, bench, g, room.players, rounds);

  if (viewed < completed) {
    const r = viewed + 1; // izlenen tur
    const st = replayGame(scenario, cfg, myHist.slice(0, r), bench);
    const next = () => {
      setViewed(r);
      setStep("playback");
    };
    if (step === "news") {
      const sh = shockAfter(r)!;
      return <NewsScreen header={header} shock={sh} comments={comments[shocks.indexOf(sh)]} rounds={scenario.rounds} onDone={next} />;
    }
    return (
      <PlaybackScreen
        key={r}
        header={header}
        scenario={scenario}
        state={st}
        bench={bench}
        cfg={cfg}
        animate
        lastShock={shockAfter(r - 1)}
        extra={<Leaderboard rows={tableAt(r)} myId={me} title={`SIRALAMA · TUR ${r}`} />}
        doneLabel={st.finished ? "SONUÇ" : "DEVAM"}
        onDone={() => (shockAfter(r) && r < scenario.rounds ? setStep("news") : next())}
      />
    );
  }

  if (room.phase === "playing") {
    const st = replayGame(scenario, cfg, myHist, bench);
    const sent = g.submitted.includes(me);
    if (!sent) {
      return (
        <AllocateScreen
          key={completed}
          header={header}
          scenario={scenario}
          state={st}
          cfg={cfg}
          lastShock={shockAfter(completed)}
          onSubmit={(t) => mp.submit(completed, t)}
        />
      );
    }
    const players = room.players.filter((p) => g.history[p.id]);
    return (
      <div className="screen">
        {header}
        <div className="panel center">
          <div className="sprite-stage">
            <Sprite className="sprite" map={OWL} palette={OWL_PAL} />
          </div>
          <h2 className="h2">KARARIN GÖNDERİLDİ</h2>
          <p>Diğer oyuncular bekleniyor. Kararlar tur bitince açıklanır.</p>
          {players.map((p) => (
            <div key={p.id} className="btn-row" style={{ justifyContent: "space-between" }}>
              <span>
                {p.name}
                {!p.connected && <span className="muted small"> (çevrimdışı)</span>}
              </span>
              <span>{g.submitted.includes(p.id) ? <span className="up">✔ hazır</span> : <span className="blink muted">düşünüyor…</span>}</span>
            </div>
          ))}
        </div>
        {completed > 0 && <Leaderboard rows={tableAt(completed)} myId={me} title={`SIRALAMA · TUR ${completed}`} />}
      </div>
    );
  }

  // Oyun bitti
  const st = replayGame(scenario, cfg, myHist, bench);
  const result = computeScore(st.values, bench, scenario.cashGrowth, cfg.score);
  const finalTable = tableAt(scenario.rounds);
  const rank = finalTable.findIndex((r) => r.id === me) + 1;
  return (
    <ResultScreen
      scenario={scenario}
      realScenario={real}
      shocks={shocks}
      comments={comments}
      state={st}
      bench={bench}
      result={result}
      cfg={cfg}
      share={`${shareText({ result, rounds: st.rounds, threshold: cfg.roundSquareThreshold })}\nMultiplayer: ${rank}./${finalTable.length}`}
      extra={
        <>
          <div className="breaking" style={{ animation: "none", background: rank === 1 ? "#1f8a3a" : "var(--red)" }}>
            {rank === 1 ? "👑 KAZANDIN!" : `${finalTable[0].name.toLocaleUpperCase("tr-TR")} KAZANDI · SEN ${rank}.`}
          </div>
          <Leaderboard rows={finalTable} myId={me} title="FİNAL SIRALAMASI (SKOR)" final />
        </>
      }
      actions={
        <>
          {isHost ? (
            <MpLobbyAgain mp={mp} file={file} />
          ) : (
            <p className="center small muted">Oda sahibi yeni oyun başlatırsa otomatik katılırsın.</p>
          )}
          <button className="btn secondary" onClick={() => void mp.leave().then(onMenu)}>
            {isHost ? "ODAYI KAPAT" : "ODADAN ÇIK"}
          </button>
        </>
      }
    />
  );
}

/** Oda sahibi için: aynı odada yeni oyun. */
function MpLobbyAgain({ mp, file }: { mp: Mp; file: ScenarioFile }) {
  const room = mp.room!;
  const online = room.players.filter((p) => p.connected).length;
  const again = () => {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const s = file.scenarios[bytes[0] % file.scenarios.length];
    mp.start({ scenarioId: s.id, seed: randomSeed(), assetCount: s.assets.length, rounds: s.rounds, roundSeconds: room.game?.roundSeconds ?? 90 });
  };
  return (
    <button className="btn red" disabled={online < 2} onClick={again}>
      ▶ AYNI ODADA YENİ OYUN
    </button>
  );
}

/* =========================== DURUM EKRANLARI =========================== */

export function MpStatusScreen({ title, text, onRetry, onMenu }: { title: string; text?: string | null; onRetry?: () => void; onMenu: () => void }) {
  return (
    <div className="screen" style={{ justifyContent: "center" }}>
      <div className="panel center">
        <h2 className="h2">{title}</h2>
        {text && <p>{text}</p>}
        {onRetry && (
          <button className="btn" onClick={onRetry}>
            TEKRAR DENE
          </button>
        )}
        <button className="btn secondary" onClick={onMenu}>
          MENÜ
        </button>
      </div>
      <Disclaimer />
    </div>
  );
}
