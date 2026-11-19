import { useEffect, useState } from "react";
import { computeScore, replayGame, shareText, trSignedPct, trTl, type GameConfig, type ScenarioFile } from "../engine";
import { MAX_PLAYERS, ROUND_SECONDS_OPTIONS, sanitizePlayerName } from "../multiplayer/protocol";
import { standings, type Standing } from "../multiplayer/standings";
import type { useMultiplayer } from "../multiplayer/useMultiplayer";
import { storage } from "../storage/local";
import { OWL, OWL_PAL, Sprite, useEnterKey } from "./pixel";
import { AllocateScreen, Disclaimer, InaugurationScreen, NewsScreen, PlaybackScreen, ResultScreen } from "./screens";
import { freshGame, rememberPlayed } from "./newGame";
import { ScoreSubmit } from "./online";
import { t, upper } from "../i18n";
import { GameMenu } from "./settings";
import { useGameSetup } from "./useGameSetup";

type Mp = ReturnType<typeof useMultiplayer>;

function startOptions(file: ScenarioFile, roundSeconds: number) {
  const { scenario: s, seed } = freshGame(file);
  return { scenarioId: s.id, seed, assetCount: s.assets.length, rounds: s.rounds, roundSeconds };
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

/** Ad girilmemişse kullanılacak ad; bir kez üretilip saklanır. */
function defaultName() {
  const saved = sanitizePlayerName(storage.loadName());
  if (saved) return saved;
  const name = `${t("Oyuncu")} ${10 + Math.floor(Math.random() * 90)}`;
  storage.saveName(name);
  return name;
}

export function MpEntry({ mp, initialCode, onMenu }: { mp: Mp; initialCode: string; onMenu: () => void }) {
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState(initialCode);
  const [badLetter, setBadLetter] = useState(false);
  const playerName = () => sanitizePlayerName(name) || defaultName();
  const validCode = /^[A-HJ-NP-Z]{4}$/.test(code);
  const busy = mp.status === "connecting";
  const create = () => !busy && mp.create(playerName());
  const join = () => !busy && validCode && mp.join(code, playerName());
  useEnterKey(validCode ? join : create);

  // 4 geçerli harf yazılınca kendiliğinden katıl (aynı kodu hata sonrası tekrar denemez)
  const [tried, setTried] = useState("");
  useEffect(() => {
    if (!validCode || busy || tried === code) return;
    setTried(code);
    mp.join(code, playerName());
  }, [code, validCode, busy, tried]); // eslint-disable-line react-hooks/exhaustive-deps -- yalnızca kod değişince

  const input = { background: "#000", border: 0, boxShadow: "0 0 0 3px var(--frame)", padding: "6px 10px", width: "100%", fontSize: 24 };
  return (
    <div className="screen">
      <div className="title-sub" style={{ marginTop: 6 }}>
        ⚔ {t("MULTİPLAYER")}
      </div>
      <div className="panel tight">
        <h2 className="h2">{t("ODAYA KATIL")}</h2>
        <p className="small" style={{ margin: "2px 0 6px" }}>
          {t("Arkadaşının ekranındaki 4 harfli kodu yaz, oyuna otomatik girersin.")}
        </p>
        <input
          value={code}
          maxLength={4}
          autoFocus={!initialCode}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          onChange={(e) => {
            const raw = e.target.value.toLocaleUpperCase("tr").replace(/İ/g, "I");
            setBadLetter(/[IO]/.test(raw));
            setCode(raw.replace(/[^A-HJ-NP-Z]/g, "").slice(0, 4));
          }}
          placeholder={t("KOD")}
          aria-label={t("Oda kodu")}
          style={{ ...input, textAlign: "center", letterSpacing: 12, fontSize: 40 }}
        />
        {badLetter && (
          <p className="small" style={{ margin: "6px 0 0", color: "var(--orange)" }}>
            {t("Oda kodlarında I ve O harfi yok; kodu tekrar kontrol et.")}
          </p>
        )}
        {validCode && !busy && mp.error && (
          <button className="btn secondary" onClick={join} style={{ marginTop: 8 }}>
            ▶ {t("TEKRAR DENE")}
          </button>
        )}
      </div>
      {busy && <p className="center blink" style={{ margin: 0 }}>{t("BAĞLANIYOR...")}</p>}
      {mp.error && <p className="center down" style={{ margin: 0 }}>{t(mp.error)}</p>}
      <div className="panel tight">
        <h2 className="h2">{t("ODA KUR")}</h2>
        <p className="small" style={{ margin: "2px 0 6px" }}>
          {t("Sana bir kod verilir; arkadaşların bu kodu yazarak katılır. Oyun boyunca bu sekmeyi açık tut.")}
        </p>
        <button className="btn" disabled={busy} onClick={create}>
          ▶ {t("ODA KUR")}
        </button>
      </div>
      <div className="panel tight">
        <label className="small">
          {t("Adın")} <span className="muted">{t("(isteğe bağlı)")}</span>
          <input
            value={name}
            maxLength={16}
            onChange={(e) => {
              setName(e.target.value);
              storage.saveName(sanitizePlayerName(e.target.value));
            }}
            placeholder={t("Oyuncu")}
            style={{ ...input, fontSize: 20, padding: "4px 10px" }}
          />
        </label>
      </div>
      <div style={{ flex: 1 }} />
      <button className="btn secondary" onClick={onMenu}>
        {t("MENÜ")}
      </button>
      <p className="disclaimer" style={{ margin: 0 }}>
        {t("Bağlantı tarayıcıdan tarayıcıya kurulur (PeerJS). Bazı kurumsal veya mobil ağlarda bağlantı kurulamayabilir.")}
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
    mp.start(startOptions(file, secs));
  };
  useEnterKey(isHost ? start : null);

  const share = async () => {
    const text = `${t("Başkan Dedi Ki odama gel! MULTİPLAYER'a gir, kodu yaz: {code}", { code: room.code })}\n${inviteLink(room.code)}`;
    try {
      if (typeof navigator.share === "function") await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* kullanıcı iptal etti */
    }
  };

  return (
    <div className="screen">
      <div className="score-head">
        <div className="title-sub" style={{ fontSize: 18 }}>
          {t("ODA")}
          <br />
          {t("KODU")}
        </div>
        <div className="score-num" style={{ letterSpacing: 10, fontSize: 56 }}>
          {room.code}
        </div>
      </div>
      <div className="panel tight">
        <p className="small center" style={{ margin: "0 0 6px" }}>
          {t("Arkadaşın MULTİPLAYER'a girip bu kodu yazsın, odaya otomatik gelir.")}
        </p>
        <button className="btn secondary" onClick={() => void share()}>
          {copied ? t("KOD PAYLAŞILDI ✔") : t("KODU PAYLAŞ")}
        </button>
      </div>
      <div className="panel tight grow" style={{ flex: "0 1 auto" }}>
        <h2 className="h2">{t("OYUNCULAR {n}", { n: `${room.players.length}/${MAX_PLAYERS}` })}</h2>
        {room.players.map((p) => (
          <div key={p.id} className="btn-row" style={{ justifyContent: "space-between", padding: "4px 0" }}>
            <span>
              <span className={p.connected ? "up" : "muted"}>●</span> {p.name}
              {p.id === mp.myId && <span className="muted"> {t("(sen)")}</span>}
            </span>
            {p.id === room.hostId && <span className="small" style={{ color: "var(--yellow)" }}>{t("ODA SAHİBİ")}</span>}
          </div>
        ))}
      </div>
      {room.phase === "finished" && (
        <p className="center small muted" style={{ margin: 0 }}>
          {t("Önceki oyun bitti. Oda sahibi yeni oyunu başlatabilir.")}
        </p>
      )}
      <div style={{ flex: 1 }} />
      {isHost ? (
        <div className="panel tight">
          <div className="btn-row" style={{ flexWrap: "wrap", gap: 8, alignItems: "center", margin: "2px 0 6px" }}>
            <h2 className="h2" style={{ fontSize: 18 }}>
              {t("TUR SÜRESİ")}
            </h2>
            {ROUND_SECONDS_OPTIONS.map((s) => (
              <button key={s} className={`chip ${secs === s ? "on" : ""}`} style={{ fontSize: 16, padding: "3px 6px" }} onClick={() => setSecs(s)}>
                {t("{n} sn", { n: s })}
              </button>
            ))}
          </div>
          <p className="small muted" style={{ margin: "0 0 6px", fontSize: 14 }}>
            {t('Süreye haber okuma ve animasyon dahil. Süresinde karar vermeyen "değiştirmeden devam" sayılır.')}
          </p>
          <button className="btn red" disabled={!canStart} onClick={start}>
            ▶ {t("OYUNU BAŞLAT")}
          </button>
          {!canStart && <p className="center small muted">{t("Başlatmak için en az 2 oyuncu gerekli.")}</p>}
        </div>
      ) : (
        <p className="center blink">{t("Oda sahibinin başlatması bekleniyor...")}</p>
      )}
      <button className="btn secondary" onClick={() => void mp.leave().then(onMenu)}>
        {isHost ? t("ODAYI KAPAT") : t("ODADAN ÇIK")}
      </button>
      {mp.error && <p className="center down">{t(mp.error)}</p>}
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
  return (
    <div className="news-strip" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, borderColor: "var(--yellow)", position: "sticky", top: 0, zIndex: 10 }}>
      <span>
        <span style={{ marginRight: 6 }}>
          <GameMenu
            inline
            onExit={() => void mp.leave().then(onMenu)}
            exitLabel={isHost ? t("ODAYI KAPAT") : t("ODADAN ÇIK")}
            exitQuestion={
              isHost
                ? t("Odayı kapatırsan oyun herkes için biter. Emin misin?")
                : t("Odadan çıkmak istediğine emin misin? Bu oyuna geri dönemezsin.")
            }
          />
        </span>
        {t("ODA")} <b style={{ color: "var(--yellow)" }}>{room.code}</b>
        {mp.status === "reconnecting" && <span className="down blink"> · {t("yeniden bağlanıyor")}</span>}
      </span>
      {room.phase === "playing" ? (
        <span>
          {t("{n} gönderdi", { n: `${sent}/${total}` })} ·{" "}
          <b style={{ color: secs !== null && secs <= 10 ? "var(--red)" : "var(--yellow)" }}>⏱ {t("{n} sn", { n: secs ?? "-" })}</b>
        </span>
      ) : (
        <span>{t("OYUN BİTTİ")}</span>
      )}
    </div>
  );
}

/* =========================== SIRALAMA =========================== */

function Leaderboard({ rows, myId, title, final, plain }: { rows: Standing[]; myId: string; title: string; final?: boolean; plain?: boolean }) {
  return (
    <div className={plain ? "" : "panel tight"}>
      <h2 className="h2" style={{ fontSize: 18 }}>
        {title}
      </h2>
      <div className="stat-grid small" style={{ gridTemplateColumns: "auto 1fr auto auto", marginTop: 4 }}>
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
        {!r.connected && <span className="muted small"> {t("(çevrimdışı)")}</span>}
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
  if (!real) return <p className="center down">{t("Senaryo bulunamadı (oyun sürümleri farklı olabilir).")}</p>;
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
  const { scenario, shocks, comments, news, bench, shockAfter } = useGameSetup(real, g.seed, cfg);
  const completed = g.round;
  const myHist = g.history[me] ?? [];
  // Sonradan bağlanan (yeniden yükleyen) oyuncu geçmiş turları tekrar izlemez
  const [viewed, setViewed] = useState(() => completed);
  const [step, setStep] = useState<"playback" | "news">("playback");
  // Açılış konuşması yalnızca ilk turda (sonradan bağlanan, tur 1 bittikten sonra görmez)
  const [introDone, setIntroDone] = useState(() => g.round > 0);
  const now = useNow();
  const remaining = room.phase === "playing" ? Math.max(0, g.deadline - (now + mp.clockOffset)) : null;
  const header = <MpBar mp={mp} remaining={remaining} onMenu={onMenu} />;
  useEffect(() => rememberPlayed(real, g.seed), [real, g.seed]);
  const isHost = room.hostId === me;

  const tableAt = (rounds: number) => standings(scenario, cfg, bench, g, room.players, rounds);

  if (!introDone && g.round === 0 && room.phase === "playing" && !g.submitted.includes(me)) {
    return <InaugurationScreen header={header} onDone={() => setIntroDone(true)} />;
  }

  if (viewed < completed) {
    const r = viewed + 1; // izlenen tur
    const st = replayGame(scenario, cfg, myHist.slice(0, r), bench);
    const next = () => {
      setViewed(r);
      setStep("playback");
    };
    if (step === "news") {
      const sh = shockAfter(r)!;
      return <NewsScreen header={header} shock={sh} comments={comments[shocks.indexOf(sh)]} news={news[shocks.indexOf(sh)]} rounds={scenario.rounds} onDone={next} />;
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
        extra={<Leaderboard rows={tableAt(r)} myId={me} title={t("SIRALAMA · TUR {n}", { n: r })} />}
        doneLabel={st.finished ? t("SONUÇ") : t("DEVAM")}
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
          onSubmit={(tg) => mp.submit(completed, tg)}
        />
      );
    }
    const players = room.players.filter((p) => g.history[p.id]);
    return (
      <div className="screen">
        {header}
        <div className="panel center grow" style={{ flex: "0 1 auto" }}>
          <div className="sprite-stage" style={{ height: 64 }}>
            <Sprite className="sprite" map={OWL} palette={OWL_PAL} scale={4} />
          </div>
          <h2 className="h2">{t("KARARIN GÖNDERİLDİ")}</h2>
          <p className="small" style={{ margin: "4px 0 8px" }}>
            {t("Diğer oyuncular bekleniyor. Kararlar tur bitince açıklanır.")}
          </p>
          {players.map((p) => (
            <div key={p.id} className="btn-row" style={{ justifyContent: "space-between" }}>
              <span>
                {p.name}
                {!p.connected && <span className="muted small"> {t("(çevrimdışı)")}</span>}
              </span>
              <span>
                {g.submitted.includes(p.id) ? <span className="up">✔ {t("hazır")}</span> : <span className="blink muted">{t("düşünüyor…")}</span>}
              </span>
            </div>
          ))}
        </div>
        {completed > 0 && (
          <div className="grow">
            <Leaderboard rows={tableAt(completed)} myId={me} title={t("SIRALAMA · TUR {n}", { n: completed })} />
          </div>
        )}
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
      news={news}
      state={st}
      bench={bench}
      result={result}
      cfg={cfg}
      share={`${shareText({ result, rounds: st.rounds, threshold: cfg.roundSquareThreshold })}\nMultiplayer: ${rank}./${finalTable.length}`}
      online={<ScoreSubmit gameKey={`mp.${g.scenarioId}.${g.seed}`} mode="mp" score={result.score} />}
      extra={
        <>
          <div className="breaking slim" style={{ animation: "none", background: rank === 1 ? "#1f8a3a" : "var(--red)" }}>
            {rank === 1 ? `👑 ${t("KAZANDIN!")}` : t("{name} KAZANDI · SEN {rank}.", { name: upper(finalTable[0].name), rank })}
          </div>
          <Leaderboard rows={finalTable} myId={me} title={t("FİNAL SIRALAMASI (SKOR)")} final plain />
          {!isHost && <p className="center small muted">{t("Oda sahibi yeni oyun başlatırsa otomatik katılırsın.")}</p>}
        </>
      }
      actions={
        <>
          {isHost && <MpLobbyAgain mp={mp} file={file} />}
          <button className="btn secondary" onClick={() => void mp.leave().then(onMenu)}>
            {isHost ? t("ODAYI KAPAT") : t("ODADAN ÇIK")}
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
  const again = () => mp.start(startOptions(file, room.game?.roundSeconds ?? 90));
  return (
    <button className="btn red" disabled={online < 2} onClick={again}>
      ▶ {t("YENİ OYUN (AYNI ODA)")}
    </button>
  );
}

/* =========================== DURUM EKRANLARI =========================== */

export function MpStatusScreen({ title, text, onRetry, onMenu }: { title: string; text?: string | null; onRetry?: () => void; onMenu: () => void }) {
  return (
    <div className="screen" style={{ justifyContent: "center" }}>
      <div className="panel center">
        <h2 className="h2">{title}</h2>
        {text && <p>{t(text)}</p>}
        {onRetry && (
          <button className="btn" onClick={onRetry}>
            {t("TEKRAR DENE")}
          </button>
        )}
        <button className="btn secondary" onClick={onMenu}>
          {t("MENÜ")}
        </button>
      </div>
      <Disclaimer />
    </div>
  );
}
