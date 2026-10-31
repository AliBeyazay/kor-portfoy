import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  currentWeights,
  decisionIndex,
  portfolioValue,
  rebalance,
  roundSquare,
  tlIndexed,
  tlPrices,
  trNumber,
  trPct,
  trSignedPct,
  trTl,
  type GameConfig,
  type GameState,
  type Scenario,
  commentWasRight,
  type MarketComment,
  type ScoreResult,
  type Shock,
  type Targets,
} from "../engine";
import { PriceChart, SLOT_COLORS, ValueChart } from "./charts";
import { Scene, SCENES } from "./scenes";
import {
  BEAR,
  BEAR_PAL,
  BULL,
  BULL_PAL,
  ClassIcon,
  OWL,
  OWL_PAL,
  PRESIDENT_CLOSED,
  PRESIDENT_OPEN,
  PRESIDENT_PAL,
  Skyline,
  Sprite,
  Stars,
  Typewriter,
  useCountUp,
  useEnterKey,
} from "./pixel";

export const PARODY_NOTE = "Kurgusal parodi açıklama · gerçek bir beyan değildir";

/** Son açıklamayı hatırlatan şerit. */
function NewsStrip({ shock }: { shock?: Shock }) {
  if (!shock) return null;
  return (
    <div className="news-strip">
      <b>SON AÇIKLAMA</b> · Başkan Trump: "{shock.text}"
    </div>
  );
}

/* =========================== SON DAKİKA =========================== */

export function NewsScreen({
  shock,
  comments,
  rounds,
  header,
  onDone,
}: {
  shock: Shock;
  comments: MarketComment[];
  rounds: number;
  header?: ReactNode;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [talking, setTalking] = useState(true);
  useEffect(() => {
    const flap = setInterval(() => setOpen((o) => !o), 170);
    const stop = setTimeout(() => {
      clearInterval(flap);
      setOpen(false);
      setTalking(false);
    }, 2600);
    return () => {
      clearInterval(flap);
      clearTimeout(stop);
    };
  }, []);
  useEnterKey(onDone);
  return (
    <div className="screen">
      {header}
      <div className="breaking">● SON DAKİKA ●</div>
      <div className="center h2">BAŞKAN TRUMP KONUŞUYOR</div>
      <div className="podium-stage">
        <Sprite className={talking ? "" : "sprite"} map={open ? PRESIDENT_OPEN : PRESIDENT_CLOSED} palette={PRESIDENT_PAL} scale={9} />
      </div>
      <div className="speech">
        <Typewriter text={`"${shock.text}"`} speed={35} />
      </div>
      <p className="small muted center">{PARODY_NOTE}</p>
      <div className="panel">
        <h2 className="h2">PİYASA YORUMLARI</h2>
        {comments.map((c, i) => (
          <div key={i} className={`comment ${c.contrarian ? "contra" : ""}`}>
            <span className="firm">{c.firm}:</span>"{c.text}"
          </div>
        ))}
        <p className="small muted" style={{ marginBottom: 0 }}>
          Kurumlar ve yorumlar hayalidir. Yorumcular yanılabilir; kime güveneceğine sen karar ver.
        </p>
      </div>
      <div className="panel dark">
        <p style={{ margin: 0 }}>
          Piyasalar bu açıklamaya <b>tur {shock.afterRound + 1}</b> boyunca tepki verecek. Tepki her zaman beklendiği gibi olmayabilir.
          Dağılımını gözden geçir!
        </p>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Açıklama {shock.afterRound}/{rounds - 1}
        </p>
      </div>
      <button className="btn red" onClick={onDone}>
        ▶ DAĞILIMA GEÇ
        <span className="key">ENTER</span>
      </button>
    </div>
  );
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function trDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${AYLAR[m - 1]} ${y}`;
}

export function Disclaimer() {
  return (
    <p className="disclaimer">
      Bu bir eğitim oyunudur, yatırım tavsiyesi içermez. Geçmiş performans gelecekteki sonuçların göstergesi değildir.
    </p>
  );
}

function SceneBackdrop() {
  return (
    <>
      <div className="sky" />
      <Stars />
      <Skyline />
      <div className="sea" />
    </>
  );
}

/* =========================== BAŞLIK =========================== */

export function MenuScreen(props: {
  canResume: boolean;
  stats: { played: number; avg: number; best: number };
  onNew: () => void;
  onResume: () => void;
  onMultiplayer: () => void;
}) {
  const [howTo, setHowTo] = useState(false);
  useEnterKey(howTo ? () => setHowTo(false) : props.canResume ? props.onResume : props.onNew);
  return (
    <div className="screen" style={{ paddingTop: 28 }}>
      <SceneBackdrop />
      <div className="scene-content">
        <img
          className="logo-mark"
          src={`${import.meta.env.BASE_URL}logo.svg`}
          alt="Başkan Dedi Ki logosu: kürsüde konuşan parodi başkan karikatürü"
          width={112}
          height={112}
        />
        <h1 className="title-xl">
          BAŞKAN
          <br />
          DEDİ Kİ
        </h1>
        <div className="title-sub">PİYASA OYUNU</div>
        <div style={{ height: "6vh", minHeight: 30 }} />
        {howTo ? (
          <div className="panel">
            <h2 className="h2">NASIL OYNANIR</h2>
            <ul className="menu">
              <li>6–7 varlık var, her biri farklı türden: Borsa İstanbul, ABD borsası, altın, devlet tahvili, kripto, döviz, petrol.</li>
              <li>Türleri görürsün; tam olarak hangi varlık olduğu ve hangi tarihler olduğu oyun sonunda açıklanır.</li>
              <li>100.000 sanal TL'yi varlıklar ve nakit arasında yüzde olarak dağıt.</li>
              <li>8 tur oynanır, her tur 5 işlem günü ilerler. Her turda yeniden dağıtabilirsin.</li>
              <li>Her tur sonunda Başkan Trump (parodi) bir açıklama yapar; piyasalar sonraki turda buna tepki verir.</li>
              <li>Her alım satımda komisyon ve kayma (slippage) ödersin. Nakit faiz kazanır.</li>
              <li>Skor ham getiri değil: risk ayarlı, eşit ağırlıklı benchmark'a göre. 100 = benchmark kadar.</li>
              <li>Multiplayer'da biri oda kurar, diğerleri 4 harfli kodla katılır. Herkes aynı piyasayı ve aynı açıklamaları görür; her tur süreli.</li>
            </ul>
            <button className="btn secondary" onClick={() => setHowTo(false)} style={{ marginTop: 12 }}>
              TAMAM
            </button>
          </div>
        ) : (
          <div className="panel">
            {props.canResume && (
              <button className="btn" onClick={props.onResume}>
                ▶ DEVAM ET
              </button>
            )}
            <button className={`btn ${props.canResume ? "secondary" : ""}`} onClick={props.onNew}>
              ▶ NORMAL OYUN
            </button>
            <button className="btn red" onClick={props.onMultiplayer}>
              ⚔ MULTİPLAYER
            </button>
            <button className="btn secondary" onClick={() => setHowTo(true)}>
              NASIL OYNANIR
            </button>
            <div className="center small muted">
              Oyun: {props.stats.played}
              {props.stats.played > 0 && ` · Ortalama: ${Math.round(props.stats.avg)} · En iyi: ${props.stats.best}`}
            </div>
          </div>
        )}
        <div className="center blink" style={{ fontSize: 22 }}>
          ENTER'A BAS / DOKUN
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <div className="ticker scene-content" aria-hidden>
        <span>
          BORSA İSTANBUL ▲ ??? · ALTIN ▼ ??? · BRENT PETROL ▲ ??? · KRİPTO ▲ ??? · DÖVİZ ▼ ??? · DEVLET TAHVİLİ ▲ ??? · TARİHLER GİZLİ · FİYATLAR 100'E NORMALİZE ·
          KOMİSYON VAR · NAKİT FAİZ KAZANIR · BAŞKAN DEDİ Kİ
        </span>
      </div>
      <div className="scene-content">
        <Disclaimer />
      </div>
    </div>
  );
}

/* =========================== TUR KARTI =========================== */

export function ChapterCard({ round, rounds, scene, onDone }: { round: number; rounds: number; scene: number; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 2300);
    return () => clearTimeout(id);
  }, [onDone]);
  useEnterKey(onDone);
  const sub = round === 1 ? "İLK DAĞILIM" : round === rounds ? "SON TUR" : "5 İŞLEM GÜNÜ GEÇTİ";
  return (
    <div className="screen card-screen" onClick={onDone}>
      <Scene index={scene} />
      <div className="scene-content card-title-box" style={{ marginTop: "-10vh" }}>
        <div className="title-xl">TUR {round}</div>
        <div className="title-sub">{sub}</div>
        <div className="small" style={{ marginTop: 8 }}>
          {round} / {rounds}
        </div>
      </div>
      <div className="scene-name">📍 {SCENES[scene % SCENES.length].name}</div>
      <div className="scene-content blink small" style={{ position: "absolute", bottom: 24, right: 20 }}>
        DOKUN: GEÇ
      </div>
    </div>
  );
}

/* =========================== DAĞILIM =========================== */

export function AllocateScreen({
  scenario,
  state,
  cfg,
  lastShock,
  header,
  onSubmit,
}: {
  scenario: Scenario;
  state: GameState;
  cfg: GameConfig;
  lastShock?: Shock;
  /** Ekranın en üstünde gösterilir (ör. multiplayer süre şeridi). */
  header?: ReactNode;
  onSubmit: (t: Targets) => void;
}) {
  const s = scenario;
  const d = decisionIndex(s, state.round);
  const prices = useMemo(() => tlPrices(s).map((series) => series[d]), [s, d]);
  const indexed = useMemo(() => tlIndexed(s), [s]);
  const value = portfolioValue(state.portfolio, prices);
  const cur = currentWeights(state.portfolio, prices).map((w) => w * 100);
  const first = state.round === 0;
  const [targets, setTargets] = useState<Targets>(() => s.assets.map(() => (first ? 0 : null)));

  const effective = targets.map((t, i) => (t === null ? cur[i] : t));
  const used = effective.reduce((a, b) => a + b, 0);
  const cash = Math.max(0, 100 - used);

  const set = (i: number, v: number) => {
    const others = effective.reduce((a, b, k) => (k === i ? a : a + b), 0);
    const max = Math.floor(100 - others + 1e-9);
    setTargets((t) => t.map((x, k) => (k === i ? Math.max(0, Math.min(max, Math.round(v))) : x)));
  };

  const estimate = useMemo(() => {
    try {
      const costs = s.assets.map((a) => cfg.costs[a.costProfile]);
      return rebalance(state.portfolio, targets, prices, costs, cfg.minTradeFraction).cost;
    } catch {
      return 0;
    }
  }, [targets, state.portfolio, prices, s, cfg]);

  const changed = targets.some((t, i) => t !== null && (first || Math.abs(t - cur[i]) >= 0.5));
  const submit = () => onSubmit(targets);
  useEnterKey(submit);

  return (
    <div className="screen">
      {header}
      <div className="btn-row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 className="h2">
          TUR {state.round + 1}/{s.rounds}
        </h2>
        <div>
          <span className="muted small">PORTFÖY </span>
          <span style={{ fontSize: 24 }}>{trTl(value)}</span>
        </div>
      </div>

      <NewsStrip shock={lastShock} />

      <div className="panel dark" style={{ padding: "10px 8px" }}>
        <PriceChart
          series={indexed}
          labels={s.assets.map((a) => a.label)}
          t0={s.historyDays - 1}
          upto={d}
          total={s.assets[0].close.length}
          roundDays={s.roundDays}
          rounds={s.rounds}
        />
      </div>

      <div className="panel">
        <h2 className="h2" style={{ marginBottom: 4 }}>
          DAĞILIM
        </h2>
        {s.assets.map((a, i) => {
          const held = targets[i] === null;
          const w = effective[i];
          const chg5 = indexed[i][d] / indexed[i][Math.max(0, d - s.roundDays)] - 1;
          return (
            <div className="alloc-row" key={a.slot}>
              <div className="alloc-name">
                <span className="swatch" style={{ background: SLOT_COLORS[i] }} />
                <ClassIcon assetClass={a.assetClass} />
                <span>
                  {a.slot} · {a.label}
                </span>
                {held && !first && (
                  <span className="chip" style={{ fontSize: 15, padding: "2px 6px" }}>
                    DOKUNMA
                  </span>
                )}
              </div>
              <div className="stepper">
                <button aria-label={`${a.label} azalt`} onClick={() => set(i, (held ? Math.round(w) : w) - 5)}>
                  −
                </button>
                <span className="val">%{trNumber(w, held ? 1 : 0)}</span>
                <button aria-label={`${a.label} artır`} onClick={() => set(i, (held ? Math.round(w) : w) + 5)}>
                  +
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(w)}
                aria-label={`${a.label} ağırlığı`}
                onChange={(e) => set(i, Number(e.target.value))}
              />
              <div className="alloc-meta">
                <span>{a.hint}</span>
              </div>
              <div className="alloc-meta">
                <span>
                  son 5 gün <span className={chg5 >= 0 ? "up" : "down"}>{trSignedPct(chg5)}</span>
                </span>
                {!first && (
                  <span>
                    şu an %{trNumber(cur[i], 1)}
                    {!held && (
                      <button className="chip" style={{ marginLeft: 8, fontSize: 15, padding: "2px 6px" }} onClick={() => setTargets((t) => t.map((x, k) => (k === i ? null : x)))}>
                        GERİ AL
                      </button>
                    )}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div style={{ margin: "12px 0 6px" }} className="bar" aria-hidden>
          {effective.map((w, i) => (
            <div key={i} style={{ width: `${w}%`, background: SLOT_COLORS[i] }} />
          ))}
          <div style={{ width: `${cash}%`, background: "#d8dcf8" }} />
        </div>
        <div className="stat-grid">
          <span className="k">Nakit (faiz kazanır)</span>
          <span className="v">%{trNumber(cash, 1)}</span>
          <span className="k">Tahmini işlem maliyeti</span>
          <span className="v">{trTl(estimate)}</span>
        </div>
      </div>

      <button className="btn" onClick={submit}>
        ▶ {first ? "BAŞLA" : changed ? "ONAYLA" : "DEĞİŞTİRMEDEN DEVAM"}
        <span className="key">ENTER</span>
      </button>
      <Disclaimer />
    </div>
  );
}

/* =========================== OYNATMA =========================== */

export function PlaybackScreen({
  scenario,
  state,
  bench,
  cfg,
  animate,
  lastShock,
  header,
  extra,
  doneLabel,
  onDone,
}: {
  scenario: Scenario;
  /** Turu oynanmış durum. */
  state: GameState;
  bench: number[];
  cfg: GameConfig;
  animate: boolean;
  lastShock?: Shock;
  header?: ReactNode;
  /** Tur sonucu panelinin altında (ör. oda sıralaması). */
  extra?: ReactNode;
  doneLabel?: string;
  onDone: () => void;
}) {
  const s = scenario;
  const roundIdx = state.round - 1;
  const startDay = roundIdx * s.roundDays;
  const indexed = useMemo(() => tlIndexed(s), [s]);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [day, setDay] = useState(animate && !reduce ? 0 : s.roundDays);
  const done = day >= s.roundDays;

  useEffect(() => {
    if (done) return;
    const id = setTimeout(() => setDay((x) => x + 1), day === 0 ? 500 : 700);
    return () => clearTimeout(id);
  }, [day, done]);

  const skip = () => setDay(s.roundDays);
  useEnterKey(done ? onDone : skip);

  const v = state.values[startDay + day];
  const prev = state.values[startDay + Math.max(0, day - 1)];
  const dayChg = day === 0 ? 0 : v / prev - 1;
  const mood = dayChg > 0.0005 ? "bull" : dayChg < -0.0005 ? "bear" : "owl";
  const rec = state.rounds[roundIdx];

  return (
    <div className="screen">
      {header}
      <div className="btn-row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 className="h2">
          TUR {state.round}/{s.rounds}
        </h2>
        <div className="day-counter">
          GÜN {day}/{s.roundDays}
        </div>
      </div>

      <NewsStrip shock={lastShock} />

      <div className="panel dark" style={{ padding: "10px 8px" }}>
        <PriceChart
          series={indexed}
          labels={s.assets.map((a) => a.label)}
          t0={s.historyDays - 1}
          upto={decisionIndex(s, roundIdx) + day}
          total={s.assets[0].close.length}
          roundDays={s.roundDays}
          rounds={s.rounds}
          height={200}
        />
      </div>

      <div className="panel">
        <div className="btn-row" style={{ alignItems: "center" }}>
          <div className="sprite-stage" style={{ flex: "0 0 104px" }}>
            {mood === "bull" && <Sprite className="sprite" map={BULL} palette={BULL_PAL} />}
            {mood === "bear" && <Sprite className="sprite" map={BEAR} palette={BEAR_PAL} />}
            {mood === "owl" && <Sprite className="sprite" map={OWL} palette={OWL_PAL} />}
          </div>
          <div style={{ flex: 1 }}>
            <div className="muted small">PORTFÖY DEĞERİ</div>
            <div className="big-value">{trTl(v)}</div>
            <div className={dayChg > 0 ? "up" : dayChg < 0 ? "down" : "muted"}>
              {day === 0 ? "işlemler yapıldı" : `bugün ${trSignedPct(dayChg, 2)}`} {mood === "bull" ? "· BOĞA!" : mood === "bear" ? "· AYI!" : ""}
            </div>
          </div>
        </div>
      </div>

      {done ? (
        <>
          <div className="panel">
            <h2 className="h2">
              TUR SONUCU <span className="square">{roundSquare(rec, cfg.roundSquareThreshold)}</span>
            </h2>
            <div className="stat-grid">
              <span className="k">Senin turun</span>
              <span className={`v ${rec.valueEnd >= rec.valueStart ? "up" : "down"}`}>{trSignedPct(rec.valueEnd / rec.valueStart - 1, 2)}</span>
              <span className="k">Benchmark</span>
              <span className="v">{trSignedPct(rec.benchEnd / rec.benchStart - 1, 2)}</span>
              <span className="k">Bu tur işlem maliyeti</span>
              <span className="v">{trTl(rec.cost)}</span>
            </div>
            <div style={{ marginTop: 8 }}>
              <ValueChart values={state.values} bench={bench.slice(0, state.values.length)} total={s.rounds * s.roundDays} height={140} />
            </div>
            <div className="small muted center">sarı = sen · kesikli = benchmark</div>
          </div>
          {extra}
          <button className="btn" onClick={onDone}>
            ▶ {doneLabel ?? (state.finished ? "SONUÇ" : "SONRAKİ TUR")}
            <span className="key">ENTER</span>
          </button>
        </>
      ) : (
        <button className="btn secondary" onClick={skip}>
          ▶▶ HIZLI GEÇ
        </button>
      )}
    </div>
  );
}

/* =========================== SONUÇ =========================== */

export function ResultScreen({
  scenario,
  realScenario,
  shocks,
  comments,
  extra,
  actions,
  state,
  bench,
  result,
  share,
  cfg,
}: {
  /** Şoklu (oynanan) senaryo. */
  scenario: Scenario;
  /** Şoksuz, gerçek tarihsel senaryo. */
  realScenario: Scenario;
  shocks: Shock[];
  comments: MarketComment[][];
  /** Skorun hemen altında gösterilir (ör. multiplayer sıralaması). */
  extra?: ReactNode;
  /** Sayfa sonundaki düğmeler (yeni oyun, menü). */
  actions: ReactNode;
  state: GameState;
  bench: number[];
  result: ScoreResult;
  share: string;
  cfg: GameConfig;
}) {
  const s = scenario;
  const shown = Math.round(useCountUp(result.score));
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const indexed = useMemo(() => tlIndexed(s), [s]);
  const realIndexed = useMemo(() => tlIndexed(realScenario), [realScenario]);
  const t0 = s.historyDays - 1;
  const last = s.assets[0].close.length - 1;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ text: share });
    } catch {
      /* kullanıcı iptal etti veya desteklenmiyor */
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const r = result;

  return (
    <div className="screen">
      <div className="title-sub" style={{ marginTop: 8 }}>
        OYUN BİTTİ
      </div>
      <div className="score-num">{shown}</div>
      <div className="center">
        {r.score > 100 ? "Benchmark'ı yendin!" : r.score === 100 ? "Benchmark ile başa baş." : "Benchmark önde bitirdi."}
      </div>
      <div className="center square">{state.rounds.map((x) => roundSquare(x, cfg.roundSquareThreshold)).join("")}</div>

      {extra}

      <div className="panel">
        <h2 className="h2">KARNE</h2>
        <div className="stat-grid">
          <span className="k">Senin getirin (TL)</span>
          <span className={`v ${r.player.totalReturn >= 0 ? "up" : "down"}`}>{trSignedPct(r.player.totalReturn)}</span>
          <span className="k">Benchmark getirisi</span>
          <span className="v">{trSignedPct(r.bench.totalReturn)}</span>
          <span className="k">Sadece nakit olsaydı</span>
          <span className="v">{trSignedPct(r.cashReturn)}</span>
          <span className="k">Maks. düşüş (sen / bm)</span>
          <span className="v">
            {trPct(r.player.mdd)} / {trPct(r.bench.mdd)}
          </span>
          <span className="k">Sharpe benzeri (sen / bm)</span>
          <span className="v">
            {trNumber(r.player.sharpe, 2)} / {trNumber(r.bench.sharpe, 2)}
          </span>
          <span className="k">Ödenen işlem maliyeti</span>
          <span className="v">{trTl(state.totalCost)}</span>
        </div>
        <ValueChart values={state.values} bench={bench} total={s.rounds * s.roundDays} height={150} />
        <div className="small muted center">sarı = sen · kesikli = benchmark</div>
        <details className="small" style={{ marginTop: 8 }}>
          <summary>Skor nasıl hesaplandı?</summary>
          <p>
            Her günün getirisinden o günün nakit getirisini çıkardık (TL faizini nötrlemek için). Bunun ortalamasını oynaklığa böldük
            (Sharpe benzeri oran) ve maksimum düşüş × {cfg.score.kappa} kadar ceza düştük. Aynı hesabı eşit ağırlıklı, hiç dokunulmayan
            benchmark için yaptık. Skor = 100 + {cfg.score.scale} × (senin değerin − benchmark'ın değeri).
          </p>
        </details>
      </div>

      <div className="panel">
        <h2 className="h2">PERDE ARKASI</h2>
        <p style={{ marginTop: 6 }}>
          {trDate(s.reveal.startDate)} – {trDate(s.reveal.endDate)}
          <br />
          <span className="muted small">oyun {trDate(s.reveal.playStartDate)} tarihinde başladı</span>
        </p>
        {s.meta.easyToRecognize && <p className="small" style={{ color: "var(--orange)" }}>★ Kolay tanınan dönem: {s.meta.famousPeriods.join(", ")}</p>}
        {s.reveal.assets.map((a, i) => (
          <div className="reveal-asset" key={a.slot}>
            <div className="alloc-name">
              <span className="swatch" style={{ background: SLOT_COLORS[i] }} />
              <ClassIcon assetClass={a.assetClass} />
              <span>
                {a.slot}: {a.name}
              </span>
            </div>
            <div className="small">
              {s.assets[i].label} · oyunda {trSignedPct(indexed[i][last] / indexed[i][t0] - 1)} · gerçekte{" "}
              {trSignedPct(realIndexed[i][last] / realIndexed[i][t0] - 1)} (TL)
            </div>
            <div className="small muted">Kaynak: {a.source}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2 className="h2">BAŞKANIN ETKİSİ</h2>
        <p className="small muted" style={{ marginTop: 4 }}>
          {PARODY_NOTE}. Fiyatlara oyun için eklendi; "gerçekte" değerleri tarihsel veridir.
        </p>
        {shocks.map((sh, k) => (
          <div className="reveal-asset" key={sh.afterRound}>
            <div>
              Tur {sh.afterRound} sonrası: "{sh.text}"
            </div>
            {sh.reversed && <div className="small" style={{ color: "var(--orange)" }}>Piyasa beklenenin tersine tepki verdi!</div>}
            <div className="small">
              {sh.realized.every((r) => r === 0)
                ? "Piyasa umursamadı."
                : sh.realized
                    .map((r, i) => ({ r, label: s.assets[i].label }))
                    .filter((x) => x.r !== 0)
                    .map((x) => (
                      <span key={x.label} className={x.r > 0 ? "up" : "down"} style={{ marginRight: 10 }}>
                        {x.label} {trSignedPct(x.r)}
                      </span>
                    ))}
            </div>
            {comments[k]?.map((c, j) => {
              const right = commentWasRight(c, sh);
              return (
                <div key={j} className="small" style={{ paddingLeft: 10 }}>
                  {right === null ? "•" : right ? <span className="up">✔</span> : <span className="down">✘</span>} {c.firm}
                  {c.contrarian ? " (ters görüş)" : ""}
                </div>
              );
            })}
          </div>
        ))}
        {(() => {
          const judged = shocks.flatMap((sh, k) => (comments[k] ?? []).map((c) => commentWasRight(c, sh))).filter((x) => x !== null);
          const ok = judged.filter(Boolean).length;
          return judged.length ? (
            <p className="small" style={{ marginBottom: 0 }}>
              Yorumcu karnesi: {judged.length} yorumdan {ok} tanesi haklı çıktı.
            </p>
          ) : null;
        })()}
      </div>

      <div className="panel">
        <h2 className="h2">DÖNEM NOTU</h2>
        <Typewriter text={s.reveal.note} />
        {!s.reveal.noteReviewed && <p className="small muted">Bu not otomatik üretildi ve henüz elle kontrol edilmedi.</p>}
      </div>

      <div className="panel">
        <h2 className="h2">PAYLAŞ</h2>
        <div className="share-box" style={{ margin: "8px 0 12px" }}>
          {share}
        </div>
        <div className="btn-row">
          <button className="btn" onClick={copy}>
            {copied === "ok" ? "KOPYALANDI ✔" : "KOPYALA"}
          </button>
          {canShare && (
            <button className="btn secondary" onClick={nativeShare}>
              PAYLAŞ
            </button>
          )}
        </div>
        {copied === "fail" && <p className="small down">Panoya erişilemedi; metni seçip elle kopyalayabilirsin.</p>}
      </div>

      <div className="panel dark">{actions}</div>

      <p className="disclaimer">
        Veri: Yahoo Finance (kişisel prototip), TCMB (politika faizi). Döviz kurları ve fiyatlar günlük kapanıştır; farklı piyasaların
        kapanış saatleri farklıdır.
      </p>
      <Disclaimer />
    </div>
  );
}
