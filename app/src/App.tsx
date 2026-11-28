import { useCallback, useEffect, useMemo, useState } from "react";
import costs from "./config/costs.json";
import {
  computeScore,
  isValidSeed,
  newGame,
  playRound,
  shareText,
  withCryptoFile,
  type GameConfig,
  type Scenario,
  type ScenarioFile,
  type Targets,
} from "./engine";
import { useMultiplayer } from "./multiplayer/useMultiplayer";
import { historyStats, storage, type Phase, type Progress } from "./storage/local";
import { MpEntry, MpGame, MpLobby, MpStatusScreen } from "./ui/mp";
import { AllocateScreen, ChapterCard, InaugurationScreen, MenuScreen, NewsScreen, PlaybackScreen, ResultScreen } from "./ui/screens";
import { freshGame, rememberPlayed } from "./ui/newGame";
import { onlineEnabled } from "./online/config";
import { LeaderboardPage, ScoreSubmit } from "./ui/online";
import { DancingPresident } from "./ui/pixel";
import { GameMenu } from "./ui/settings";
import { sceneOrder } from "./ui/scenes";
import { useGameSetup } from "./ui/useGameSetup";
import { localizeFile } from "./ui/content";
import { t } from "./i18n";

const cfg = costs as GameConfig;

/**
 * Adresler:
 *   /                       ana menü
 *   ?oyun=S-0042.<tohum>    normal oyun (rastgele senaryo + başkan açıklamaları tohumu)
 *   ?mp                     multiplayer girişi
 *   ?oda=ABCD               multiplayer davet linki
 *   ?skor                   skor tablosu
 */
type Route = { kind: "menu" } | { kind: "scores" } | { kind: "game"; key: string; scenarioId: string; seed: string } | { kind: "mp"; code: string };

function route(): Route {
  const q = new URLSearchParams(window.location.search);
  const game = /^([A-Z]+-\d{1,6})\.([A-Za-z0-9]{4,24})$/.exec(q.get("oyun") ?? "");
  if (game && isValidSeed(game[2])) return { kind: "game", key: `${game[1]}.${game[2]}`, scenarioId: game[1], seed: game[2] };
  const code = (q.get("oda") ?? "").toUpperCase();
  if (q.has("mp") || q.has("oda")) return { kind: "mp", code: /^[A-HJ-NP-Z]{4}$/.test(code) ? code : "" };
  if (q.has("skor")) return { kind: "scores" };
  return { kind: "menu" };
}

function go(search: string) {
  window.location.assign(`${window.location.pathname}${search}`);
}

/** Yeni normal oyun: son oynananlarla en az çakışan rastgele senaryo ve başkan açıklamaları. */
function startNewGame(file: ScenarioFile) {
  const { scenario, seed } = freshGame(file);
  go(`?oyun=${scenario.id}.${seed}`);
}

export default function App() {
  const [file, setFile] = useState<ScenarioFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    import("./data/scenarios.json")
      // Kripto Para her oyunda olsun (2014 öncesi senaryolara da eklenir, bkz. engine/crypto.ts)
      .then((m) => setFile(localizeFile(withCryptoFile(m.default as unknown as ScenarioFile))))
      .catch(() => setError(t("Senaryo verisi yüklenemedi.")));
  }, []);

  if (error) return <Shell><p className="center down">{error}</p></Shell>;
  if (!file) {
    return (
      <Shell>
        <div className="boot-screen">
          <DancingPresident className="dancer" />
          <p className="center blink">{t("YÜKLENİYOR...")}</p>
        </div>
      </Shell>
    );
  }
  return <Router file={file} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="crt"><div className="screen">{children}</div></div>;
}

function Router({ file }: { file: ScenarioFile }) {
  const r = useMemo(route, []);
  if (r.kind === "game") {
    const scenario = file.scenarios.find((s) => s.id === r.scenarioId);
    if (!scenario) {
      return (
        <Shell>
          <p className="center down" style={{ marginTop: "30vh" }}>{t("Bu oyun linki geçersiz.")}</p>
          <button className="btn" onClick={() => go("")}>{t("MENÜ")}</button>
        </Shell>
      );
    }
    return <NormalGame gameKey={r.key} seed={r.seed} realScenario={scenario} onNew={() => startNewGame(file)} />;
  }
  if (r.kind === "mp") return <Multiplayer file={file} initialCode={r.code} />;
  if (r.kind === "scores") {
    return (
      <div className="crt">
        <LeaderboardPage enabled={onlineEnabled} onMenu={() => go("")} />
      </div>
    );
  }
  return <Menu file={file} />;
}

/* =========================== MENÜ =========================== */

function Menu({ file }: { file: ScenarioFile }) {
  const current = storage.loadCurrent();
  const canResume = !!current && !storage.loadProgress(current)?.done && storage.loadProgress(current) !== null;
  return (
    <div className="crt">
      <MenuScreen
        canResume={canResume}
        stats={historyStats(storage.loadHistory())}
        onNew={() => startNewGame(file)}
        onResume={() => current && go(`?oyun=${current}`)}
        onMultiplayer={() => go("?mp")}
        onScores={() => go("?skor")}
      />
    </div>
  );
}

/* =========================== NORMAL OYUN =========================== */

function freshProgress(s: Scenario): Progress {
  // Her yeni oyun Başkan'ın açılış konuşmasıyla başlar
  return { scenarioId: s.id, phase: "intro", state: newGame(s, cfg), done: false };
}

function NormalGame({ gameKey, seed, realScenario, onNew }: { gameKey: string; seed: string; realScenario: Scenario; onNew: () => void }) {
  const { scenario, shocks, comments, news, bench, shockAfter } = useGameSetup(realScenario, seed, cfg);
  const scenes = useMemo(() => sceneOrder(seed), [seed]);
  const [animate, setAnimate] = useState(false);
  const [p, setP] = useState<Progress>(() => {
    const saved = storage.loadProgress(gameKey);
    // Senaryo havuzu güncellenince (ör. yeni varlık türü) eski kayıt yeni senaryoya uymaz: baştan başla
    if (!saved || saved.scenarioId !== realScenario.id || saved.state.portfolio.units.length !== realScenario.assets.length) {
      return freshProgress(realScenario);
    }
    // Yeniden yüklemede oynatma animasyonunu tekrar etme
    return saved.phase === "playback" ? { ...saved, phase: "roundEnd" } : saved;
  });

  useEffect(() => {
    storage.saveProgress(gameKey, p);
    if (!p.done) storage.saveCurrent(gameKey);
  }, [p, gameKey]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [p.phase, p.state.round]);

  // Bu oyunu "son oynananlar"a yaz ki yeni oyunlarda tekrar gelmesin
  useEffect(() => rememberPlayed(realScenario, seed), [realScenario, seed]);

  const go2 =useCallback((phase: Phase) => setP((x) => ({ ...x, phase })), []);
  const result = useMemo(
    () => (p.state.finished ? computeScore(p.state.values, bench, scenario.cashGrowth, cfg.score) : null),
    [p.state, bench, scenario],
  );

  const finish = () => {
    if (!result) return;
    storage.saveResult(gameKey, {
      scenarioId: scenario.id,
      score: result.score,
      playerReturn: result.player.totalReturn,
      benchReturn: result.bench.totalReturn,
      finishedAt: Date.now(),
    });
    storage.saveCurrent(null);
    setP((x) => ({ ...x, done: true, phase: "result" }));
  };

  let body: JSX.Element;
  switch (p.phase) {
    case "intro":
      body = <InaugurationScreen onDone={() => go2("card")} />;
      break;
    case "card":
      body = <ChapterCard round={p.state.round + 1} rounds={scenario.rounds} scene={scenes[p.state.round % scenes.length]} onDone={() => go2("allocate")} />;
      break;
    case "allocate":
      body = (
        <AllocateScreen
          scenario={scenario}
          state={p.state}
          cfg={cfg}
          lastShock={shockAfter(p.state.round)}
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
          cfg={cfg}
          bench={bench}
          animate={animate && p.phase === "playback"}
          lastShock={shockAfter(p.state.round - 1)}
          onDone={() => {
            setAnimate(false);
            if (p.state.finished) finish();
            else go2(shockAfter(p.state.round) ? "news" : "card");
          }}
        />
      );
      break;
    case "news": {
      const sh = shockAfter(p.state.round);
      body = sh ? (
        <NewsScreen shock={sh} comments={comments[shocks.indexOf(sh)]} news={news[shocks.indexOf(sh)]} rounds={scenario.rounds} onDone={() => go2("card")} />
      ) : (
        <ChapterCard round={p.state.round + 1} rounds={scenario.rounds} scene={scenes[p.state.round % scenes.length]} onDone={() => go2("allocate")} />
      );
      break;
    }
    case "result":
      body = result ? (
        <ResultScreen
          scenario={scenario}
          shocks={shocks}
          comments={comments}
          news={news}
          state={p.state}
          bench={bench}
          result={result}
          cfg={cfg}
          share={shareText({ result, rounds: p.state.rounds, threshold: cfg.roundSquareThreshold })}
          online={<ScoreSubmit gameKey={gameKey} mode="tek" score={result.score} />}
          actions={
            <>
              <button className="btn" onClick={onNew}>
                ▶ {t("YENİ OYUN")}
              </button>
              <button className="btn red" onClick={() => go("?mp")}>
                ⚔ {t("MULTİ")}
              </button>
              <button className="btn secondary" onClick={() => go("")}>
                {t("MENÜ")}
              </button>
            </>
          }
        />
      ) : (
        <p>{t("Sonuç yok.")}</p>
      );
      break;
  }

  return (
    <div className="crt">
      {body}
      <GameMenu onExit={() => go("")} exitLabel={p.done ? t("MENÜYE DÖN") : undefined} exitQuestion={p.done ? t("Ana menüye dönmek istiyor musun?") : undefined} />
    </div>
  );
}

/* =========================== MULTİPLAYER =========================== */

function Multiplayer({ file, initialCode }: { file: ScenarioFile; initialCode: string }) {
  const mp = useMultiplayer();
  // Odadan çıkınca önce durum temizlensin (kapanış uyarısı kalksın), sonra menüye git
  const toMenu = () => window.setTimeout(() => go(""), 0);

  // Oda sahibi sekmeyi kapatırsa oda kapanır: uyar
  useEffect(() => {
    if (mp.role !== "host" || !mp.room) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [mp.role, mp.room]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mp.room?.phase, mp.room?.game?.round]);

  let body: JSX.Element;
  if (mp.status === "closed") {
    body = <MpStatusScreen title={t("ODA KAPANDI")} text={mp.error} onMenu={toMenu} />;
  } else if (mp.status === "failed" && mp.room) {
    body = <MpStatusScreen title={t("BAĞLANTI KOPTU")} text={mp.error} onRetry={() => mp.room && mp.join(mp.room.code, storage.loadName())} onMenu={toMenu} />;
  } else if (!mp.room) {
    body = <MpEntry mp={mp} initialCode={initialCode} onMenu={toMenu} />;
  } else if (mp.room.phase === "lobby" || !mp.room.game) {
    body = <MpLobby mp={mp} file={file} onMenu={toMenu} />;
  } else {
    body = <MpGame mp={mp} file={file} cfg={cfg} onMenu={toMenu} />;
  }
  return <div className="crt">{body}</div>;
}
