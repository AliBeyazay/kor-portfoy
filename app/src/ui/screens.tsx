import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  currentWeights,
  decisionIndex,
  portfolioValue,
  rebalance,
  roundSquare,
  snapWeight,
  WEIGHT_STEP,
  tlIndexed,
  tlPrices,
  pctOf,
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
  type NewsItem,
  type WorldHeadline,
} from "../engine";
import { assetColor, PriceChart, ValueChart } from "./charts";
import { Scene, SCENES } from "./scenes";
import {
  BEAR,
  BEAR_PAL,
  BULL,
  BULL_PAL,
  ClassIcon,
  DancingPresident,
  iconKey,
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
  WhiteHouse,
} from "./pixel";
import { useInstall } from "./install";
import { AccountChip } from "./online";
import { LangSwitch, RulesList } from "./settings";
import { PriceTicker } from "./ticker";
import { sfx } from "./sound";
import { roundSlogan } from "./slogans";
import { commentText, fmtDate } from "./content";
import { getLang, t, tc, upper } from "../i18n";

/** Akan yazının hızı (piksel/saniye). */
const STRIP_SPEED = 45;

/**
 * Son açıklamayı hatırlatan tek satırlık şerit. "SON AÇIKLAMA" sabit durur; açıklama sığmıyorsa
 * yanında sürekli akar. Dokununca akış durur ve açıklamanın tamamı alt satırlara açılır.
 */
function NewsStrip({ shock }: { shock?: Shock }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLSpanElement>(null);
  const [scroll, setScroll] = useState(false);
  const text = shock ? t('Başkan: "{text}"', { text: tc(shock.text) }) : "";

  // Yazı kutuya sığmıyorsa: iki kopya yan yana, ilk kopyanın genişliği kadar kayıp başa döner (kesintisiz)
  useLayoutEffect(() => {
    const b = box.current;
    const t = track.current;
    if (!b || !t || open) return;
    const first = t.firstElementChild as HTMLElement | null;
    const w = first?.offsetWidth ?? 0;
    const fits = w <= b.clientWidth;
    setScroll(!fits);
    if (!fits) {
      t.style.setProperty("--strip-dist", `-${w}px`);
      t.style.animationDuration = `${w / STRIP_SPEED}s`;
    }
  }, [text, open]);

  if (!shock) return null;
  return (
    <div className={`news-strip one strip ${open ? "open" : ""}`} onClick={() => setOpen((o) => !o)} title={tc(shock.text)}>
      <b>{t("SON AÇIKLAMA")}</b>
      <span className="strip-sep"> · </span>
      {open ? (
        <span className="strip-full">{text}</span>
      ) : (
        <span className="strip-box" ref={box}>
          <span className={`strip-track ${scroll ? "run" : ""}`} ref={track}>
            <span className="strip-item">{text}</span>
            {scroll && <span className="strip-item" aria-hidden>{text}</span>}
          </span>
        </span>
      )}
    </div>
  );
}

/* =========================== AÇILIŞ =========================== */

export const INAUGURATION_SPEECH =
  "Kazandık! Hem de tarihin en büyük zaferiyle! Make America Great Again! Amerika'yı yeniden büyük yapacağız. Ve unutmayın: her sözüm piyasaları sallayacak. Portföyünüzü hazırlayın... Oyun başlasın!";

/** Yeni oyunun ilk ekranı: göreve başlayan Başkan'ın (parodi) konuşması; oyuna başlama sinyali. */
export function InaugurationScreen({ header, onDone }: { header?: ReactNode; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [talking, setTalking] = useState(true);
  useEffect(() => {
    const fanfare = setTimeout(sfx.anthem, 0);
    let tick = 0;
    const flap = setInterval(() => {
      setOpen((o) => !o);
      // Fanfar bittikten sonra ağız her açıldığında kısa bir "bla"
      if (++tick > 6 && tick % 2 === 1) sfx.talk();
    }, 170);
    const stop = setTimeout(() => {
      clearInterval(flap);
      setOpen(false);
      setTalking(false);
    }, 3800);
    return () => {
      clearTimeout(fanfare);
      clearInterval(flap);
      clearTimeout(stop);
    };
  }, []);
  useEnterKey(onDone);
  return (
    <div className="screen inauguration" onClick={onDone}>
      <div className="sky" />
      <Stars />
      <div className="scene-content inaug-body">
        {header}
        <div className="breaking slim">★ {t("YEMİN TÖRENİ")} ★</div>
        <p className="center small" style={{ margin: 0 }}>
          {t("2024 seçimlerini kazanan Başkan göreve başladı")}
        </p>
        <div className="news-head">
          <Sprite className={talking ? "" : "sprite"} map={open ? PRESIDENT_OPEN : PRESIDENT_CLOSED} palette={PRESIDENT_PAL} scale={5} />
          <div className="speech">
            <Typewriter text={`"${t(INAUGURATION_SPEECH)}"`} speed={35} />
          </div>
        </div>
        <p className="small center" style={{ margin: "0 auto", fontSize: 14, background: "rgba(0,0,0,.6)", padding: "1px 6px" }}>
          {t("Kurgusal parodi konuşma · gerçek bir beyan değildir")}
        </p>
        {/* Konuşmayla alttaki yazı arasındaki boş alanı Beyaz Saray doldurur */}
        <div className="wh-slot">
          <WhiteHouse />
        </div>
        <div className="maga" aria-hidden>
          MAKE AMERICA
          <br />
          GREAT AGAIN
        </div>
        <button
          className="btn red"
          onClick={(e) => {
            e.stopPropagation();
            onDone();
          }}
        >
          ▶ {t("OYUNA BAŞLA")}
          <span className="key short-hide">ENTER</span>
        </button>
      </div>
    </div>
  );
}

/* =========================== SON DAKİKA =========================== */

export function NewsScreen({
  shock,
  comments,
  news,
  rounds,
  header,
  onDone,
}: {
  shock: Shock;
  comments: MarketComment[];
  news: WorldHeadline[];
  rounds: number;
  header?: ReactNode;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [talking, setTalking] = useState(true);
  useEffect(() => {
    const alarm = setTimeout(sfx.breaking, 0);
    let tick = 0;
    const flap = setInterval(() => {
      setOpen((o) => !o);
      // Alarm bittikten sonra ağız her açıldığında kısa bir "bla"
      if (++tick > 4 && tick % 2 === 1) sfx.talk();
    }, 170);
    const stop = setTimeout(() => {
      clearInterval(flap);
      setOpen(false);
      setTalking(false);
    }, 2600);
    return () => {
      clearTimeout(alarm);
      clearInterval(flap);
      clearTimeout(stop);
    };
  }, []);
  useEnterKey(onDone);
  return (
    <div className="screen">
      {header}
      <div className="breaking slim">● {t("SON DAKİKA")} ●</div>
      <div className="news-head">
        <Sprite className={talking ? "" : "sprite"} map={open ? PRESIDENT_OPEN : PRESIDENT_CLOSED} palette={PRESIDENT_PAL} scale={5} />
        <div className="speech">
          <Typewriter text={`"${tc(shock.text)}"`} speed={35} />
        </div>
      </div>
      <p className="small muted center" style={{ margin: 0, fontSize: 14 }}>
        {t("Kurgusal parodi · gerçek beyan değildir")} · {shock.afterRound}/{rounds - 1}
      </p>
      <div className="panel grow news-panel">
        <h2 className="h2">{t("PİYASA YORUMU")}</h2>
        {comments.map((c, i) => (
          <div key={i} className={`comment c ${c.contrarian ? "contra" : ""}`}>
            <span className="firm">{tc(c.firm)}:</span>"{commentText(c)}"
          </div>
        ))}
        <h2 className="h2 world-title">{t("DÜNYA GÜNDEMİ")}</h2>
        {news.map((h) => (
          <div key={h.text} className="headline">
            <span className="region">{tc(h.region)}</span> {tc(h.text)}
          </div>
        ))}
        <p className="small muted news-note">{t("Kurum ve haberler kurgusal; haberler de fiyatı etkiler.")}</p>
      </div>
      <p className="small center" style={{ margin: 0 }}>
        {t("Piyasanın tepkisi:")} <b style={{ color: "var(--yellow)" }}>{t("TUR {n}", { n: shock.afterRound + 1 })}</b> ·{" "}
        {t("dağılımını gözden geçir!")}
      </p>
      <button className="btn red" onClick={onDone}>
        ▶ {t("DAĞILIMA GEÇ")}
        <span className="key">ENTER</span>
      </button>
    </div>
  );
}

export function Disclaimer() {
  return (
    <p className="disclaimer">
      {t("Bu bir eğitim oyunudur, yatırım tavsiyesi içermez. Geçmiş performans gelecekteki sonuçların göstergesi değildir.")}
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
  onScores: () => void;
}) {
  const [overlay, setOverlay] = useState<null | "howTo" | "install">(null);
  const install = useInstall();
  const close = () => setOverlay(null);
  useEnterKey(overlay ? close : props.canResume ? props.onResume : props.onNew);
  const onInstall = async () => {
    if (install.canPrompt) {
      await install.prompt();
    } else {
      setOverlay("install");
    }
  };
  return (
    <div className="screen">
      <SceneBackdrop />
      <div className="menu-lang">
        <LangSwitch />
      </div>
      <div className="menu-account">
        <AccountChip />
      </div>
      <div className="scene-content menu-title" style={{ gap: 6, marginTop: "2dvh" }}>
        <div className="menu-hero">
          <DancingPresident className="dancer" />
        </div>
        <h1 className={`title-xl ${getLang() === "zh" ? "cjk" : ""}`}>
          {/* İki satırlık başlık: çeviride satır sonu "|" ile verilir */}
          {t("BAŞKAN|DEDİ Kİ")
            .split("|")
            .map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {line}
              </Fragment>
            ))}
        </h1>
        <div className="title-sub">{t("PİYASA OYUNU")}</div>
      </div>
      <div style={{ flex: "1 1 0", minHeight: 8, maxHeight: "8dvh" }} />
      <div className="scene-content" style={{ gap: 6 }}>
        <div className="panel menu-panel" style={{ paddingBottom: 4 }}>
          {props.canResume && (
            <button className="btn" onClick={props.onResume}>
              ▶ {t("DEVAM ET")}
            </button>
          )}
          <button className={`btn ${props.canResume ? "secondary" : ""}`} onClick={props.onNew}>
            ▶ {t("NORMAL OYUN")}
          </button>
          <button className="btn red" onClick={props.onMultiplayer}>
            ⚔ {t("MULTİPLAYER")}
          </button>
          <button className="btn secondary" onClick={props.onScores}>
            🏆 {t("SKOR TABLOSU")}
          </button>
          <div className="btn-row actions">
            <button className="btn secondary" onClick={() => setOverlay("howTo")}>
              {t("NASIL OYNANIR")}
            </button>
            {!install.installed && (
              <button className="btn secondary" onClick={() => void onInstall()}>
                📲 {t("TELEFONA YÜKLE")}
              </button>
            )}
          </div>
          <div className="center small muted" style={{ marginBottom: 4 }}>
            {t("Oyun: {n}", { n: props.stats.played })}
            {props.stats.played > 0 && ` · ${t("Ortalama: {n}", { n: Math.round(props.stats.avg) })} · ${t("En iyi: {n}", { n: props.stats.best })}`}
          </div>
        </div>
        <div className="center blink short-hide" style={{ fontSize: 20 }}>
          {t("ENTER'A BAS / DOKUN")}
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <PriceTicker />
      <div className="scene-content">
        <Disclaimer />
      </div>
      {overlay === "howTo" && (
        <div className="overlay" onClick={close}>
          <div className="panel grow" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2">{t("NASIL OYNANIR")}</h2>
            <RulesList />
            <button className="btn secondary" onClick={close} style={{ marginTop: 10 }}>
              {t("TAMAM")}
            </button>
          </div>
        </div>
      )}
      {overlay === "install" && (
        <div className="overlay" onClick={close} style={{ justifyContent: "center" }}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2">📲 {t("TELEFONA YÜKLE")}</h2>
            {install.ios ? (
              <ol className="small" style={{ paddingLeft: 22, margin: "8px 0" }}>
                <li>{t("Bu sayfayı Safari'de aç.")}</li>
                <li>{t("Alttaki Paylaş düğmesine (kare ve yukarı ok ⬆) dokun.")}</li>
                <li>{t("Ana Ekrana Ekle'yi seç, sonra Ekle.")}</li>
              </ol>
            ) : (
              <ol className="small" style={{ paddingLeft: 22, margin: "8px 0" }}>
                <li>{t("Tarayıcının menüsünü aç (sağ üstteki ⋮).")}</li>
                <li>{t("Uygulamayı yükle veya Ana ekrana ekle'yi seç.")}</li>
                <li>{t("Oyun ana ekranında simge olarak görünür ve tam ekran açılır.")}</li>
              </ol>
            )}
            <p className="small muted" style={{ marginTop: 0 }}>
              {t("Yükleme ücretsizdir, mağaza gerekmez. Normal oyun internetsiz de çalışır; multiplayer için internet gerekir.")}
            </p>
            <button className="btn secondary" onClick={close}>
              {t("TAMAM")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================== TUR KARTI =========================== */

export function ChapterCard({ round, rounds, scene, onDone }: { round: number; rounds: number; scene: number; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(sfx.round, 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    const id = setTimeout(onDone, 2300);
    return () => clearTimeout(id);
  }, [onDone]);
  useEnterKey(onDone);
  const sub = round === 1 ? t("İLK DAĞILIM") : round === rounds ? t("SON TUR") : t("5 İŞLEM GÜNÜ GEÇTİ");
  return (
    <div className="screen card-screen" onClick={onDone}>
      <Scene index={scene} />
      <div className="scene-content card-title-box" style={{ marginTop: "-10vh" }}>
        <div className="title-xl">{t("TUR {n}", { n: round })}</div>
        <div className="title-sub">{sub}</div>
        <div className="small" style={{ marginTop: 8 }}>
          {round} / {rounds}
        </div>
      </div>
      <div className="scene-name">📍 {t(SCENES[scene % SCENES.length].name)}</div>
      <div className="scene-content blink small" style={{ position: "absolute", bottom: 24, right: 20 }}>
        {t("DOKUN: GEÇ")}
      </div>
    </div>
  );
}

/* =========================== DAĞILIM =========================== */

/** Değişim çubuklarının dönemleri (işlem günü). */
const PERIODS = [
  { id: "w", days: 5, label: "1 HAFTA" },
  { id: "m", days: 21, label: "1 AY" },
  { id: "q", days: 63, label: "3 AY" },
] as const;
type PeriodId = (typeof PERIODS)[number]["id"];
const periodDays = (p: PeriodId) => PERIODS.find((x) => x.id === p)!.days;

/** Varlığın seçilen dönemdeki TL değişimi: sütun grafiği ve satırlar aynı sayıyı kullanır. */
const periodChange = (indexed: number[][], i: number, d: number, days: number) => indexed[i][d] / indexed[i][Math.max(0, d - days)] - 1;
/** Sütun ve satırda aynı yazım: %10'un altı tek ondalık, üstü tam sayı (dar sütuna sığsın). */
const chgText = (chg: number) => trSignedPct(chg, Math.abs(chg) < 0.0995 ? 1 : 0);

/**
 * Dağılım ekranının grafiği: seçilen dönemde her varlığın yüzde değişimi, yan yana sütunlar.
 * Artan yukarı (üstünde yeşil yüzde), azalan aşağı (kırmızı); en çok artan solda.
 * Çok çizgili grafiğe göre borsaya yabancı oyuncu için okunması kolay. Sütuna dokununca
 * o varlığın tek çizgilik grafiği açılır.
 */
function ChangeBars({
  scenario: s,
  indexed,
  d,
  period,
  onPeriod,
  onPick,
}: {
  scenario: Scenario;
  indexed: number[][];
  d: number;
  period: PeriodId;
  onPeriod: (p: PeriodId) => void;
  onPick: (i: number) => void;
}) {
  const days = periodDays(period);
  const rows = s.assets
    .map((a, i) => ({ i, a, chg: periodChange(indexed, i, d, days) }))
    .sort((x, y) => y.chg - x.chg);
  const max = Math.max(0.005, ...rows.map((r) => Math.abs(r.chg)));
  return (
    <div className="chg-box">
      <div className="chg-periods" role="tablist">
        {PERIODS.map((p) => (
          <button key={p.id} role="tab" aria-selected={p.id === period} className={`chip ${p.id === period ? "on" : ""}`} onClick={() => onPeriod(p.id)}>
            {t(p.label)}
          </button>
        ))}
      </div>
      <div className="chg-cols">
        {rows.map(({ i, a, chg }) => {
          const h = `${(Math.abs(chg) / max) * 100}%`;
          const color = assetColor(iconKey(a), i);
          const cls = chg > 0.0005 ? "up" : chg < -0.0005 ? "down" : "muted";
          return (
            <button key={a.slot} className="chg-col" onClick={() => onPick(i)} aria-label={`${a.label} ${chgText(chg)}`}>
              <span className="cpos">
                {chg >= 0 && <span className={`cval ${cls}`}>{chgText(chg)}</span>}
                {chg > 0 && <i style={{ height: h, background: color }} />}
              </span>
              <span className="cneg">
                {chg < 0 && <i style={{ height: h, background: color }} />}
                {chg < 0 && <span className={`cval ${cls}`}>{chgText(chg)}</span>}
              </span>
              <span className="cico">
                <ClassIcon assetClass={iconKey(a)} scale={2} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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

  // Seçilen ağırlıklar yalnızca %5'in katları olur (bkz. engine/weights.ts)
  const set = (i: number, v: number) => {
    const others = effective.reduce((a, b, k) => (k === i ? a : a + b), 0);
    setTargets((t) => t.map((x, k) => (k === i ? snapWeight(v, others) : x)));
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
  /** Açıklaması açık olan varlık; grafik alanında yalnızca onun çizgisi gösterilir. */
  const [sel, setSel] = useState<number | null>(null);
  // Varsayılan 1 hafta = bir tur; satırlardaki yüzdeler de seçilen döneme göre
  const [period, setPeriod] = useState<PeriodId>("w");
  const alphaOrder = useMemo(
    () => s.assets.map((_, i) => i).sort((x, y) => s.assets[x].label.localeCompare(s.assets[y].label, getLang())),
    [s],
  );

  return (
    <div className="screen">
      {header}
      <div className="topbar">
        <h2 className="h2">{t("TUR {n}", { n: `${state.round + 1}/${s.rounds}` })}</h2>
        <div>
          <span className="muted small">{t("PORTFÖY")} </span>
          <span className="val">{trTl(value)}</span>
        </div>
      </div>

      <NewsStrip shock={lastShock} />

      <div className="panel dark chart-box fill">
        {sel === null ? (
          // Varsayılan: seçilen dönemde her varlığın yüzde değişimi, sağa-sola çubuklar
          <ChangeBars scenario={s} indexed={indexed} d={d} period={period} onPeriod={setPeriod} onPick={setSel} />
        ) : (
          // Satıra dokununca yalnızca o varlığın tek çizgilik grafiği
          <div className="one-asset">
            <div className="one-asset-head">
              <span>
                <ClassIcon assetClass={iconKey(s.assets[sel])} scale={2} /> {upper(s.assets[sel].label)}
              </span>
              <button className="chip" onClick={() => setSel(null)}>
                ◀ {t("TÜMÜ")}
              </button>
            </div>
            <PriceChart
              compact
              legend={false}
              series={[indexed[sel]]}
              labels={[s.assets[sel].label]}
              classes={[iconKey(s.assets[sel])]}
              t0={s.historyDays - 1}
              upto={d}
              total={s.assets[0].close.length}
              roundDays={s.roundDays}
              rounds={s.rounds}
            />
          </div>
        )}
      </div>

      <div className="panel tight">
        <div className="alist">
          {/* Satırlar alfabetik (oyunun dilinde): aranan varlık hep aynı yerde */}
          {alphaOrder.map((i) => {
            const a = s.assets[i];
            const held = targets[i] === null;
            const w = effective[i];
            const chg = periodChange(indexed, i, d, periodDays(period));
            const open = sel === i;
            return (
              <div className={`arow ${open ? "sel" : ""}`} key={a.slot} onClick={() => setSel(open ? null : i)}>
                <span className="ico">
                  <span className="swatch" style={{ background: assetColor(iconKey(s.assets[i]), i) }} />
                  <ClassIcon assetClass={iconKey(a)} scale={2} />
                </span>
                <span className="lbl">{a.label}</span>
                <span className={`chg ${chg >= 0 ? "up" : "down"}`} title={t(PERIODS.find((p) => p.id === period)!.label)}>
                  {chgText(chg)}
                </span>
                {/* Kaydırıcı her satırda hep açık; satıra dokunmak yalnızca açıklamayı ve grafikteki vurguyu açar */}
                <input
                  className="wslider"
                  type="range"
                  min={0}
                  max={100}
                  step={WEIGHT_STEP}
                  value={Math.round(w / WEIGHT_STEP) * WEIGHT_STEP}
                  aria-label={t("{asset} ağırlığı", { asset: a.label })}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => set(i, Number(e.target.value))}
                />
                <span className={`val ${held && !first ? "held" : ""}`}>{pctOf(w, held ? 1 : 0)}</span>
                {open && (
                  <div className="arow-extra" onClick={(e) => e.stopPropagation()}>
                    <div className="hint" title={a.hint}>
                      {!first && `${t("şu an {pct}", { pct: pctOf(cur[i], 1) })} · `}
                      {a.hint}
                    </div>
                    {!first && !held && (
                      <button className="chip" onClick={() => setTargets((tg) => tg.map((x, k) => (k === i ? null : x)))}>
                        {t("GERİ AL")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="bar thin" aria-hidden>
          {effective.map((w, i) => (
            <div key={i} style={{ width: `${w}%`, background: assetColor(iconKey(s.assets[i]), i) }} />
          ))}
          <div style={{ width: `${cash}%`, background: "#d8dcf8" }} />
        </div>
        {sel === null && (
          <div className="muted center" style={{ fontSize: 14, marginTop: 4 }}>
            {t("Satıra dokun: açıklama ve o varlığın grafiği")}
          </div>
        )}
        <div className="foot-line">
          <span>
            {t("Nakit (faizli)")} <b>{pctOf(cash, 1)}</b>
          </span>
          <span>
            {t("Komisyon")} <b>{trTl(estimate)}</b>
          </span>
        </div>
      </div>

      <button className="btn" onClick={submit}>
        ▶ {first ? t("BAŞLA") : changed ? t("ONAYLA") : t("DEĞİŞTİRMEDEN DEVAM")}
        <span className="key short-hide">ENTER</span>
      </button>
    </div>
  );
}

/* =========================== OYNATMA =========================== */

/** "+1.231 TL" / "−458 TL" */
function signedTl(x: number) {
  const r = Math.round(x);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${trNumber(Math.abs(r), 0)} TL`;
}

/** Tur sonu çubukları: her varlığın tur başından bugüne TL kazancı/kaybı (sağa artı, sola eksi). */
function PnlBars({ rows }: { rows: { key: string; label: string; color: string; pnl: number; end: number }[] }) {
  // Ölçek turun sonundaki en büyük harekete göre sabit: çubuklar gün gün büyür, zıplamaz
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.end)), ...rows.map((r) => Math.abs(r.pnl)));
  return (
    <div className="pnl-bars">
      {rows.map((r) => {
        const w = (Math.abs(r.pnl) / max) * 50;
        return (
          <Fragment key={r.key}>
            <span className="pnl-lbl">{upper(r.label)}</span>
            <span className="pnl-track">
              <span className="pnl-mid" />
              <span
                className="pnl-bar"
                style={{ width: `${w}%`, left: r.pnl >= 0 ? "50%" : `${50 - w}%`, background: r.color }}
              />
            </span>
            <span className={`pnl-val ${r.pnl > 0.5 ? "up" : r.pnl < -0.5 ? "down" : "muted"}`}>{signedTl(r.pnl)}</span>
          </Fragment>
        );
      })}
    </div>
  );
}

/**
 * Tur tur karne: her tur için iki sütun (sen / piyasa ortalaması), sıfır çizgisinin üstü kazanç, altı kayıp.
 * Oynanmamış turlar boş durur; içinde bulunulan tur canlı güncellenir.
 */
function RoundChart({ results, total, current, done }: { results: { you: number; bench: number }[]; total: number; current: number; done: boolean }) {
  const max = Math.max(0.002, ...results.flatMap((r) => [Math.abs(r.you), Math.abs(r.bench)]));
  const finished = done ? results : results.slice(0, -1);
  const ahead = finished.filter((r) => r.you > r.bench).length;
  const h = (x: number) => `${(Math.abs(x) / max) * 100}%`;
  return (
    <div className="karne">
      <div className="karne-head">
        <span>{t("TUR TUR KARNE")}</span>
        {finished.length > 0 && <span className="muted">{t("önde {n}/{m} tur", { n: ahead, m: finished.length })}</span>}
      </div>
      <div className="karne-chart">
        {Array.from({ length: total }, (_, r) => {
          const x = results[r];
          return (
            <div key={r} className={`kslot ${r === current ? "now" : ""}`}>
              <div className="kpos">
                {x && x.you > 0 && <i className="kyou up" style={{ height: h(x.you) }} />}
                {x && x.bench > 0 && <i className="kbench" style={{ height: h(x.bench) }} />}
              </div>
              <div className="kneg">
                {x && x.you < 0 && <i className="kyou down" style={{ height: h(x.you) }} />}
                {x && x.bench < 0 && <i className="kbench" style={{ height: h(x.bench) }} />}
              </div>
              <span className="kno">{r + 1}</span>
            </div>
          );
        })}
      </div>
      <div className="karne-legend">
        <span>
          <i className="kdot you" /> {t("sen")}
        </span>
        <span>
          <i className="kdot bench" /> {t("piyasa ortalaması")}
        </span>
      </div>
    </div>
  );
}

export function PlaybackScreen({
  scenario,
  state,
  cfg,
  bench,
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
  cfg: GameConfig;
  /** Piyasa ortalaması (benchmark: ilk gün eşit pay, hiç dokunulmaz) değer serisi; tur içi canlı karşılaştırma için. */
  bench: number[];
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
  const prices = useMemo(() => tlPrices(s), [s]);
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
  // Tur başından bugüne: sen (işlem maliyeti dahil) ve hiç dokunulmayan piyasa ortalaması
  const youRet = v / rec.valueStart - 1;
  const benchRet = bench[startDay + day] / bench[startDay] - 1;

  // Varlık başına TL kazanç/kayıp: tur içinde işlem olmadığı için adetler sabit (turun sonundaki portföy)
  const t0 = decisionIndex(s, roundIdx);
  const units = state.portfolio.units;
  const assetRows = s.assets
    .map((a, i) => ({
      key: a.slot,
      label: a.label,
      color: assetColor(iconKey(a), i),
      pnl: units[i] * (prices[i][t0 + day] - prices[i][t0]),
      end: units[i] * (prices[i][t0 + s.roundDays] - prices[i][t0]),
      held: units[i] * prices[i][t0] > 1,
    }))
    .filter((r) => r.held)
    .sort((x, y) => Math.abs(y.end) - Math.abs(x.end));
  // Nakit faizi: turun sonundaki nakitten geriye doğru günlük faizle
  const growth = (from: number, to: number) => {
    let g = 1;
    for (let k = from; k < to; k++) g *= s.cashGrowth[startDay + k];
    return g;
  };
  const cashStart = state.portfolio.cash / growth(0, s.roundDays);
  const cashRow =
    cashStart > 1
      ? [{ key: "cash", label: t("Nakit"), color: "#d8dcf8", pnl: cashStart * (growth(0, day) - 1), end: cashStart * (growth(0, s.roundDays) - 1) }]
      : [];
  // Çok varlık varsa en çok etkileyen 4'ü ayrı, kalanı tek "Diğer" satırı: karne de ekrana sığsın
  const MAX_ASSET_ROWS = 5;
  const shownAssets =
    assetRows.length > MAX_ASSET_ROWS
      ? [
          ...assetRows.slice(0, MAX_ASSET_ROWS - 1),
          {
            key: "other",
            label: t("Diğer ({n})", { n: assetRows.length - (MAX_ASSET_ROWS - 1) }),
            color: "#6c74a8",
            pnl: assetRows.slice(MAX_ASSET_ROWS - 1).reduce((a, r) => a + r.pnl, 0),
            end: assetRows.slice(MAX_ASSET_ROWS - 1).reduce((a, r) => a + r.end, 0),
            held: true,
          },
        ]
      : assetRows;
  const rows = [...shownAssets, ...cashRow];

  // Sesler yalnızca canlı oynatmada (sayfa yenilenince tekrar çalmaz)
  const [live] = useState(day === 0);
  useEffect(() => {
    if (!live) return;
    const id = setTimeout(() => {
      if (day === 0) sfx.trade();
      else if (done) (rec.valueEnd / rec.valueStart >= rec.benchEnd / rec.benchStart ? sfx.good : sfx.bad)();
      else if (mood === "bull") sfx.dayUp();
      else if (mood === "bear") sfx.dayDown();
    }, 0);
    return () => clearTimeout(id);
  }, [day]); // eslint-disable-line react-hooks/exhaustive-deps -- yalnızca gün değişince çal

  return (
    <div className="screen">
      {header}
      <div className="topbar">
        <h2 className="h2">{t("TUR {n}", { n: `${state.round}/${s.rounds}` })}</h2>
        <div className="day-counter" style={{ fontSize: 28 }}>
          {t("GÜN {n}", { n: `${day}/${s.roundDays}` })}
        </div>
      </div>

      {/* Sade tur sonu: değer, Başkan'ın sözü, üç kutu ve varlık başına TL kazanç/kayıp çubukları */}
      <div className="panel tight round-panel grow">
        <div className="statusbar">
          <div className={`sprite-stage mood-${mood}`}>
            {mood === "bull" && <Sprite className="sprite" map={BULL} palette={BULL_PAL} scale={3} />}
            {mood === "bear" && <Sprite className="sprite" map={BEAR} palette={BEAR_PAL} scale={3} />}
            {mood === "owl" && <Sprite className="sprite" map={OWL} palette={OWL_PAL} scale={3} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="muted small">{t("PORTFÖY DEĞERİ")}</div>
            <div className="big-value">{trTl(v)}</div>
            <div className={youRet > 0.00005 ? "up" : youRet < -0.00005 ? "down" : "muted"} style={{ fontSize: 22 }}>
              {t("bu tur {pct}", { pct: trSignedPct(youRet, 2) })}
            </div>
          </div>
          {done && <span className="square">{roundSquare(rec, cfg.roundSquareThreshold)}</span>}
        </div>

        {/* Gün gün oynarken turun açıklaması; tur bitince Başkan'ın sonuca göre sloganı (parodi) */}
        {done ? (
          <div key="slogan" className="quote-box slogan">
            {t('Başkan: "{text}"', { text: roundSlogan(s.id, state.round, rec.valueEnd / rec.valueStart >= rec.benchEnd / rec.benchStart) })}
          </div>
        ) : (
          lastShock && <div className="quote-box">{t('Başkan: "{text}"', { text: tc(lastShock.text) })}</div>
        )}

        <div className="tiles">
          <div className="tile">
            <span>{t("bu tur sen")}</span>
            <b className={youRet >= 0 ? "up" : "down"}>{trSignedPct(youRet, 2)}</b>
          </div>
          <div className="tile">
            <span>{t("piyasa ortalaması")}</span>
            <b className={benchRet >= 0 ? "up" : "down"}>{trSignedPct(benchRet, 2)}</b>
          </div>
          <div className="tile">
            <span>{t("komisyon")}</span>
            <b>{trTl(rec.cost)}</b>
          </div>
        </div>

        {rows.length > 0 ? <PnlBars rows={rows} /> : <p className="small muted center">{t("Bu turda portföyde varlık yok.")}</p>}

        <RoundChart
          results={[
            ...state.rounds.slice(0, roundIdx).map((x) => ({ you: x.valueEnd / x.valueStart - 1, bench: x.benchEnd / x.benchStart - 1 })),
            { you: youRet, bench: benchRet },
          ]}
          total={s.rounds}
          current={roundIdx}
          done={done}
        />
      </div>

      {done && extra && <div className="grow" style={{ flex: "0 1 auto" }}>{extra}</div>}

      {done ? (
        <button className="btn" onClick={onDone}>
          ▶ {doneLabel ?? (state.finished ? t("SONUÇ") : t("SONRAKİ TUR"))}
          <span className="key short-hide">ENTER</span>
        </button>
      ) : (
        <button className="btn secondary" onClick={skip}>
          ▶▶ {t("HIZLI GEÇ")}
        </button>
      )}
    </div>
  );
}

/* =========================== SONUÇ =========================== */

/** Bir açıklamanın veya haberlerin varlık başına gerçekleşen etkisi, tek satırda sarılarak. */
function EffectRow({ title, values, labels, empty }: { title: string; values: number[]; labels: string[]; empty: string }) {
  const shown = values.map((x, i) => ({ x, label: labels[i] })).filter((y) => Math.abs(y.x) >= 0.0005);
  return (
    <div className="small" style={{ display: "flex", flexWrap: "wrap", columnGap: 10 }}>
      <span className="muted">{title}:</span>
      {shown.length === 0
        ? empty
        : shown.map((y) => (
            <span key={y.label} className={y.x > 0 ? "up" : "down"} style={{ whiteSpace: "nowrap" }}>
              {y.label} {trSignedPct(y.x)}
            </span>
          ))}
    </div>
  );
}

export function ResultScreen({
  scenario,
  realScenario,
  shocks,
  comments,
  news,
  extra,
  online,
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
  news: NewsItem[][];
  /** Skorun hemen altında gösterilir (ör. multiplayer sıralaması). */
  extra?: ReactNode;
  /** Skorun altında tek satır: skor tablosuna gönderme (bkz. online.tsx ScoreSubmit). */
  online?: ReactNode;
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
  // Skor sayımı bitince: benchmark'ı yendiysen fanfar, değilse hüzünlü melodi
  useEffect(() => {
    const id = setTimeout(result.score > 100 ? sfx.win : sfx.lose, 950);
    return () => clearTimeout(id);
  }, [result.score]);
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
  const tabs: { id: ResultTab; label: string }[] = [
    ...(extra ? [{ id: "sira" as const, label: t("SIRA") }] : []),
    { id: "karne", label: t("KARNE") },
    { id: "perde", label: t("PERDE") },
    { id: "baskan", label: t("BAŞKAN") },
    { id: "not", label: t("NOT") },
    { id: "paylas", label: t("PAYLAŞ") },
  ];
  const [tab, setTab] = useState<ResultTab>(extra ? "sira" : "karne");
  const [shockPage, setShockPage] = useState(0);

  return (
    <div className="screen">
      <div className="score-head">
        <div className="score-num">{shown}</div>
        <div className="verdict">
          <div className="title-sub" style={{ fontSize: 18, textAlign: "left" }}>
            {t("OYUN BİTTİ")}
          </div>
          {r.score > 100 ? t("Piyasayı yendin!") : r.score === 100 ? t("Piyasa ile başa baş.") : t("Piyasa önde bitirdi.")}
          <div className="square" style={{ fontSize: 18 }}>
            {state.rounds.map((x) => roundSquare(x, cfg.roundSquareThreshold)).join("")}
          </div>
        </div>
      </div>
      {online}

      <div className="tabs" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={`chip ${tab === x.id ? "on" : ""}`} onClick={() => setTab(x.id)}>
            {x.label}
          </button>
        ))}
      </div>

      <div className="panel grow">
        {tab === "sira" && <div className="tab-body">{extra}</div>}

        {tab === "karne" && (
          <div className="tab-body fill-chart">
            <div className="stat-grid small">
              <span className="k">{t("Senin getirin (TL)")}</span>
              <span className={`v ${r.player.totalReturn >= 0 ? "up" : "down"}`}>{trSignedPct(r.player.totalReturn)}</span>
              <span className="k">{t("Piyasa ortalaması getirisi")}</span>
              <span className="v">{trSignedPct(r.bench.totalReturn)}</span>
              <span className="k">{t("Sadece nakit olsaydı")}</span>
              <span className="v">{trSignedPct(r.cashReturn)}</span>
              <span className="k">{t("Maks. düşüş (sen / piyasa)")}</span>
              <span className="v">
                {trPct(r.player.mdd)} / {trPct(r.bench.mdd)}
              </span>
              <span className="k">{t("Sharpe benzeri (sen / piyasa)")}</span>
              <span className="v">
                {trNumber(r.player.sharpe, 2)} / {trNumber(r.bench.sharpe, 2)}
              </span>
              <span className="k">{t("Ödenen işlem maliyeti")}</span>
              <span className="v">{trTl(state.totalCost)}</span>
            </div>
            <div style={{ flex: "1 1 0", minHeight: 90 }}>
              <ValueChart values={state.values} bench={bench} total={s.rounds * s.roundDays} roundDays={s.roundDays} height="100%" />
            </div>
            <div className="small muted center" style={{ fontSize: 14 }}>
              {t("sarı = sen · kesikli = piyasa ortalaması")}
            </div>
            <details className="small" style={{ fontSize: 15 }}>
              <summary>{t("Skor nasıl hesaplandı?")}</summary>
              {t(
                "Günlük getiriden o günün nakit getirisini çıkardık, ortalamasını oynaklığa böldük (Sharpe benzeri) ve maksimum düşüş × {kappa} ceza düştük. Aynısını piyasa ortalaması için yaptık: ilk gün her varlığa eşit pay, sonra hiç dokunulmadı. Skor = 100 + {scale} × (sen − piyasa).",
                { kappa: cfg.score.kappa, scale: cfg.score.scale },
              )}
            </details>
          </div>
        )}

        {tab === "perde" && (
          <div className="tab-body">
            <div>
              {fmtDate(s.reveal.startDate)} – {fmtDate(s.reveal.endDate)}
              <div className="muted small" style={{ fontSize: 15 }}>
                {t("oyun {date} tarihinde başladı", { date: fmtDate(s.reveal.playStartDate) })}
                {s.meta.easyToRecognize && <span style={{ color: "var(--orange)" }}> · ★ {s.meta.famousPeriods.join(", ")}</span>}
              </div>
            </div>
            <div className="reveal-table">
              <span />
              <span className="muted">{t("VARLIK")}</span>
              <span className="muted">{t("OYUNDA")}</span>
              <span className="muted">{t("GERÇEKTE")}</span>
              {/* Gerçek varlık adları (ör. Microsoft) gösterilmez: oyunda görülen türler kalır */}
              {s.assets.map((a, i) => {
                const game = indexed[i][last] / indexed[i][t0] - 1;
                const real = realIndexed[i][last] / realIndexed[i][t0] - 1;
                return (
                  <Fragment key={a.slot}>
                    <span className="ico">
                      <span className="swatch" style={{ background: assetColor(iconKey(a), i) }} />
                      <ClassIcon assetClass={iconKey(a)} scale={2} />
                    </span>
                    <span className="name">{a.label}</span>
                    <span className={game >= 0 ? "up" : "down"}>{trSignedPct(game)}</span>
                    <span className={real >= 0 ? "up" : "down"}>{trSignedPct(real)}</span>
                  </Fragment>
                );
              })}
            </div>
            <div className="muted" style={{ fontSize: 13 }}>
              {t(
                "Getiriler TL bazında, ilk karar gününden oyun sonuna. Kaynak: Yahoo Finance; politika faizi TCMB. Fiyatlar günlük kapanıştır; piyasaların kapanış saatleri farklıdır.",
              )}
            </div>
          </div>
        )}

        {tab === "baskan" &&
          (() => {
            const k = Math.min(shockPage, shocks.length - 1);
            const sh = shocks[k];
            const judged = shocks.flatMap((x, j) => (comments[j] ?? []).map((c) => commentWasRight(c, x))).filter((x) => x !== null);
            const ok = judged.filter(Boolean).length;
            if (!sh) return <p className="small muted">{t("Bu oyunda açıklama yoktu.")}</p>;
            return (
              <div className="tab-body">
                <div className="pager">
                  <button className="chip" disabled={k === 0} onClick={() => setShockPage(k - 1)} aria-label={t("önceki açıklama")}>
                    ◀
                  </button>
                  <span className="small">
                    {t("Tur {n} sonrası", { n: sh.afterRound })} · {k + 1}/{shocks.length}
                  </span>
                  <button className="chip" disabled={k === shocks.length - 1} onClick={() => setShockPage(k + 1)} aria-label={t("sonraki açıklama")}>
                    ▶
                  </button>
                </div>
                <div className="speech" style={{ margin: "4px 4px 6px", fontSize: 19, minHeight: 0, padding: "6px 10px" }}>
                  "{tc(sh.text)}"
                </div>
                {sh.reversed && <div className="small" style={{ color: "var(--orange)" }}>{t("Piyasa beklenenin tersine tepki verdi!")}</div>}
                <EffectRow title={t("Başkan")} values={sh.realized} labels={s.assets.map((a) => a.label)} empty={t("Piyasa umursamadı.")} />
                <EffectRow
                  title={t("Haberler")}
                  values={s.assets.map((_, i) => (news[k] ?? []).reduce((sum, n) => sum + n.realized[i], 0))}
                  labels={s.assets.map((a) => a.label)}
                  empty={t("Etkisi olmadı.")}
                />
                <div>
                  {comments[k]?.map((c, j) => {
                    const right = commentWasRight(c, sh);
                    return (
                      <div key={j} className="small">
                        {right === null ? "•" : right ? <span className="up">✔</span> : <span className="down">✘</span>} {tc(c.firm)}
                      </div>
                    );
                  })}
                </div>
                <div className="muted" style={{ fontSize: 14 }}>
                  {judged.length > 0 && `${t("Yorumcu karnesi: {n} yorumdan {ok} tanesi haklı çıktı.", { n: judged.length, ok })} `}
                  {t("Açıklamalar parodi, haberler kurgu; oyun içi etkileri gerçek veriden önceliklidir.")}
                </div>
              </div>
            );
          })()}

        {tab === "not" && (
          <div className="tab-body">
            <h2 className="h2">{t("DÖNEM NOTU")}</h2>
            <Typewriter text={s.reveal.note} />
            {!s.reveal.noteReviewed && <p className="small muted">{t("Bu not otomatik üretildi ve henüz elle kontrol edilmedi.")}</p>}
          </div>
        )}

        {tab === "paylas" && (
          <div className="tab-body">
            <div className="share-box">{share}</div>
            <div className="btn-row">
              <button className="btn" onClick={copy}>
                {copied === "ok" ? t("KOPYALANDI ✔") : t("KOPYALA")}
              </button>
              {canShare && (
                <button className="btn secondary" onClick={nativeShare}>
                  {t("PAYLAŞ")}
                </button>
              )}
            </div>
            {copied === "fail" && <p className="small down">{t("Panoya erişilemedi; metni seçip elle kopyalayabilirsin.")}</p>}
          </div>
        )}
      </div>

      <div className="btn-row actions">{actions}</div>
      <p className="disclaimer" style={{ margin: 0, padding: 0, fontSize: 14 }}>
        {t("Eğitim oyunudur, yatırım tavsiyesi içermez. Geçmiş performans geleceğin göstergesi değildir.")}
      </p>
    </div>
  );
}

type ResultTab = "sira" | "karne" | "perde" | "baskan" | "not" | "paylas";
