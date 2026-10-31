import { useCallback, useEffect, useMemo, useState } from "react";
import costs from "./config/costs.json";
import {
  applyShocks,
  benchmarkValues,
  computeScore,
  cyrb53,
  decodeDuel,
  duelFits,
  generateShocks,
  isValidSeed,
  istanbulDate,
  marketComments,
  newGame,
  pickDaily,
  playRound,
  replayGame,
  shareText,
  type DuelChallenge,
  type GameConfig,
  type Scenario,
  type ScenarioFile,
  type Targets,
} from "./engine";
import { storage, streak, type History, type Phase, type Progress } from "./storage/local";
import { DuelCreate, DuelVersus } from "./ui/duel";
import { AllocateScreen, ChapterCard, NewsScreen, PlaybackScreen, ResultScreen, TitleScreen } from "./ui/screens";

const cfg = costs as GameConfig;

type Mode = "daily" | "free" | "duel";

/**
 * URL parametreleri:
 *   ?serbest=S-0042.Ab12Cd34  serbest oyun (senaryo + başkan tohumu)
 *   ?duello=<kod>             düello daveti
 *   ?tarih=YYYY-MM-DD, ?senaryo=S-0042  geliştirme/test
 */
function overrides() {
  const q = new URLSearchParams(window.location.search);
  const tarih = q.get("tarih");
  const duelCode = q.get("duello");
  const free = /^([A-Z]+-\d{1,6})\.([A-Za-z0-9]{4,24})$/.exec(q.get("serbest") ?? "");
  return {
    date: tarih && /^\d{4}-\d{2}-\d{2}$/.test(tarih) ? tarih : null,
    scenarioId: q.get("senaryo"),
    duelCode,
    duel: duelCode ? decodeDuel(duelCode) : null,
    free: free && isValidSeed(free[2]) ? { scenarioId: free[1], seed: free[2] } : null,
  };
}

function randomSeed(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Rastgele senaryo ve rastgele başkan açıklamalarıyla yeni serbest oyun aç. */
function startFreeGame(file: ScenarioFile) {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const s = file.scenarios[bytes[0] % file.scenarios.length];
  window.location.assign(`${window.location.pathname}?serbest=${s.id}.${randomSeed()}`);
}

export default function App() {
  const [file, setFile] = useState<ScenarioFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    import("./data/scenarios.json")
      .then((m) => setFile(m.default as unknown as ScenarioFile))
      .catch(() => setError("Senaryo verisi yüklenemedi."));
  }, []);

  if (error) return <Shell><p className="center down">{error}</p></Shell>;
  if (!file) return <Shell><p className="center blink" style={{ marginTop: "40vh" }}>YÜKLENİYOR...</p></Shell>;
  return <Game file={file} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="crt"><div className="screen">{children}</div></div>;
}

function Game({ file }: { file: ScenarioFile }) {
  const ov = useMemo(overrides, []);
  const duel = ov.duel;
  const free = duel ? null : ov.free;
  const mode: Mode = duel ? "duel" : free ? "free" : "daily";
  const date = duel?.date ?? ov.date ?? istanbulDate(new Date());
  const pick = pickDaily(file, date, cfg.launchDate);
  const scenarioId = duel?.scenarioId ?? free?.scenarioId ?? ov.scenarioId ?? pick.scenarioId;
  const scenario: Scenario | undefined = file.scenarios.find((s) => s.id === scenarioId);
  const badLink = (ov.duelCode && (!duel || !scenario || !duelFits(duel, scenario))) || (free && !scenario);
  if (badLink) {
    return (
      <Shell>
        <p className="center down" style={{ marginTop: "30vh" }}>Bu link geçersiz veya bozuk.</p>
        <a className="btn" href={window.location.pathname} style={{ textAlign: "center", textDecoration: "none" }}>BUGÜNÜN OYUNUNA GİT</a>
      </Shell>
    );
  }
  if (!scenario) return <Shell><p className="center down">Senaryo bulunamadı.</p></Shell>;
  // Serbest oyunda tohum linkte; günlük oyunda gün numarasından türetilir (herkes aynısını görür).
  const freeSeed = free?.seed ?? duel?.seed;
  const shockSeed = freeSeed ?? `#${pick.number}`;
  const key =
    mode === "duel" ? `${date}:duel:${cyrb53(ov.duelCode!)}` : mode === "free" ? `free:${scenario.id}.${freeSeed}` : ov.scenarioId ? `${date}:${scenario.id}` : date;
  return (
    <GameFor
      key={key}
      storageKey={key}
      mode={mode}
      date={date}
      number={freeSeed ? 0 : pick.number}
      shockSeed={shockSeed}
      freeSeed={freeSeed}
      realScenario={scenario}
      duel={duel ?? undefined}
      onFree={() => startFreeGame(file)}
    />
  );
}

function freshProgress(s: Scenario): Progress {
  return { scenarioId: s.id, phase: "title", state: newGame(s, cfg), done: false };
}

function GameFor({
  storageKey,
  mode,
  date,
  number,
  shockSeed: seed,
  freeSeed,
  realScenario,
  duel,
  onFree,
}: {
  storageKey: string;
  mode: Mode;
  date: string;
  /** Günlük oyun numarası; serbest oyunda 0. */
  number: number;
  shockSeed: string;
  freeSeed?: string;
  realScenario: Scenario;
  duel?: DuelChallenge;
  onFree: () => void;
}) {
  const shocks = useMemo(() => generateShocks(realScenario, seed), [realScenario, seed]);
  const scenario = useMemo(() => applyShocks(realScenario, shocks), [realScenario, shocks]);
  const comments = useMemo(() => shocks.map((sh) => marketComments(scenario, sh, seed)), [scenario, shocks, seed]);
  const bench = useMemo(() => benchmarkValues(scenario, cfg), [scenario]);
  const rival = useMemo(() => {
    if (!duel) return null;
    try {
      const st = replayGame(scenario, cfg, duel.targets, bench);
      return { state: st, score: computeScore(st.values, bench, scenario.cashGrowth, cfg.score).score };
    } catch {
      return null;
    }
  }, [duel, scenario, bench]);
  const [history, setHistory] = useState<History>(() => storage.loadHistory());
  const [animate, setAnimate] = useState(false);

  const [saved] = useState(() => {
    const p = storage.loadProgress(storageKey);
    return p && p.scenarioId === scenario.id ? p : null;
  });
  const [p, setP] = useState<Progress>(() => (saved ? { ...saved, phase: "title" } : freshProgress(scenario)));
  const resumePhase: Phase = !saved || saved.phase === "title" ? "card" : saved.phase === "playback" ? "roundEnd" : saved.phase;

  useEffect(() => {
    storage.saveProgress(storageKey, p);
  }, [p, storageKey]);

  const go = useCallback((phase: Phase) => setP((x) => ({ ...x, phase })), []);

  const result = useMemo(
    () => (p.state.finished ? computeScore(p.state.values, bench, scenario.cashGrowth, cfg.score) : null),
    [p.state, bench, scenario],
  );

  const finish = () => {
    if (!result) return;
    // Düello ve serbest oyunlar günlük seriye ve istatistiklere sayılmaz
    if (mode !== "daily") return setP((x) => ({ ...x, done: true, phase: "result" }));
    setHistory(
      storage.saveResult(date, {
        number,
        scenarioId: scenario.id,
        score: result.score,
        playerReturn: result.player.totalReturn,
        benchReturn: result.bench.totalReturn,
      }),
    );
    setP((x) => ({ ...x, done: true, phase: "result" }));
  };

  const entries = Object.values(history);
  const stats = {
    played: entries.length,
    streak: streak(history, date),
    avg: entries.length ? entries.reduce((a, e) => a + e.score, 0) / entries.length : 0,
  };
  /** Şu anki tura etki eden son açıklama (tur r'den sonra yapılan açıklama, r+1. turu etkiler). */
  const shockFor = (completedRounds: number) => shocks.find((sh) => sh.afterRound === completedRounds);

  let body: JSX.Element;
  switch (p.phase) {
    case "title":
      body = (
        <TitleScreen
          number={number}
          finished={p.done}
          inProgress={p.state.round > 0}
          played={stats.played}
          streak={stats.streak}
          duelFrom={duel?.name}
          mode={mode}
          onStart={() => go(p.done ? "result" : resumePhase)}
          onFree={onFree}
        />
      );
      break;
    case "card":
      body = <ChapterCard round={p.state.round + 1} rounds={scenario.rounds} onDone={() => go("allocate")} />;
      break;
    case "allocate":
      body = (
        <AllocateScreen
          scenario={scenario}
          state={p.state}
          cfg={cfg}
          lastShock={shockFor(p.state.round)}
          onSubmit={(t: Targets) => {
            setAnimate(true);
            setP((x) => ({ ...x, state: playRound(x.state, scenario, cfg, t, bench), phase: "playback" }));
          }}
        />
      );
      break;
    case "playback":
    case "roundEnd":
      body = (
        <PlaybackScreen
          key={p.state.round}
          scenario={scenario}
          state={p.state}
          bench={bench}
          cfg={cfg}
          animate={animate && p.phase === "playback"}
          lastShock={shockFor(p.state.round - 1)}
          onDone={() => {
            setAnimate(false);
            if (p.state.finished) finish();
            else go(shockFor(p.state.round) ? "news" : "card");
          }}
        />
      );
      break;
    case "news": {
      const sh = shockFor(p.state.round);
      body = sh ? (
        <NewsScreen shock={sh} comments={comments[shocks.indexOf(sh)]} rounds={scenario.rounds} onDone={() => go("card")} />
      ) : <ChapterCard round={p.state.round + 1} rounds={scenario.rounds} onDone={() => go("allocate")} />;
      break;
    }
    case "result":
      body = result ? (
        <ResultScreen
          scenario={scenario}
          realScenario={realScenario}
          shocks={shocks}
          comments={comments}
          duel={
            <>
              {duel && rival && (
                <DuelVersus rival={duel} rivalState={rival.state} rivalScore={rival.score} myState={p.state} myScore={result.score} scenario={scenario} />
              )}
              <DuelCreate date={date} scenario={scenario} state={p.state} seed={freeSeed} isRematch={!!duel} />
            </>
          }
          state={p.state}
          bench={bench}
          result={result}
          cfg={cfg}
          stats={stats}
          mode={mode}
          onFree={onFree}
          share={shareText({ gameNumber: number, result, rounds: p.state.rounds, threshold: cfg.roundSquareThreshold })}
        />
      ) : (
        <p>Sonuç yok.</p>
      );
      break;
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [p.phase, p.state.round]);

  return <div className="crt">{body}</div>;
}
