import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ClassIcon } from "./pixel";
import { pctOf, trNumber } from "../engine";
import { t } from "../i18n";

/**
 * Her varlık türü kendi rengine benzer bir renkle çizilir (anahtar: pixel.tsx `iconKey`).
 * Altın sarı, Bitcoin turuncu, dolar yeşil, BIST kırmızı, ABD borsası mavi, tahvil kâğıt beyazı,
 * petrol ham petrol kahvesi, emtia buğday rengi.
 */
export const ASSET_COLORS: Record<string, string> = {
  bist: "#ff4d55",
  hisse: "#4d9bff",
  altin: "#ffd23f",
  tahvil: "#eef0f8",
  kripto: "#f7931a",
  doviz: "#4be36b",
  petrol: "#a87b52",
  emtia: "#e0c48c",
};
/** Türü bilinmeyen seriler için yedek renkler. */
const FALLBACK = ["#ffd23f", "#3fd0ff", "#ff6fae", "#4be36b", "#ff8a1f", "#b38bff", "#e6e6e6", "#c8a26a"];

export function assetColor(key: string | undefined, k = 0): string {
  return (key && ASSET_COLORS[key]) || FALLBACK[k % FALLBACK.length];
}

/** Eksen yazıları: okunur boyut ve renk. */
const AXIS = { stroke: "#6c74a8", tick: { fill: "#c8cdf0", fontSize: 13 } };

/** Yuvarlak dikey eksen basamakları (100 = başlangıç her zaman bir basamaktır): 4–6 çizgi. */
function niceTicks(lo: number, hi: number): number[] {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  const step = steps.find((s) => (hi - lo) / s <= 5) ?? 1000;
  const first = Math.floor(lo / step) * step;
  const last = Math.ceil(hi / step) * step;
  const out: number[] = [];
  for (let v = first; v <= last + 1e-9; v += step) out.push(v);
  return out;
}

/** 100'e normalize değeri başlangıca göre yüzde değişim olarak yazar: 120 → "+%20". */
function pctTick(v: number) {
  const d = Math.round(v - 100);
  return d === 0 ? pctOf(0) : `${d > 0 ? "+" : "−"}${pctOf(Math.abs(d))}`;
}

interface PriceChartProps {
  /** TL, ilk karar gününe göre 100'e normalize seriler. */
  series: number[][];
  /** Varlık türü etiketleri (ör. "Altın"); lejantta gösterilir. */
  labels?: string[];
  t0: number;
  /** Gösterilecek son indeks (dahil). */
  upto: number;
  total: number;
  roundDays: number;
  rounds: number;
  height?: number;
  /**
   * Kompakt mod: lejant yalnızca renk + tür ikonu, açıklama satırı yok, grafik bulunduğu
   * kutunun yüksekliğini doldurur. Tek ekran düzeni için.
   */
  compact?: boolean;
  /** Kompakt lejanttaki ikonlar için varlık türleri. */
  classes?: string[];
  /** Vurgulanan seri dışarıdan kontrol edilebilir. */
  focus?: number | null;
  onFocus?: (k: number | null) => void;
  /** Kompakt modda üstteki ikon lejantı (tek varlık gösterilirken gereksiz). */
  legend?: boolean;
}

/**
 * Varlık fiyat grafiği. Gelecek günler boş bırakılır; tarih yok. Yatay eksende geçmiş ve tur
 * numaraları, dikey eksende oyunun başlangıcına göre yüzde değişim yazar.
 */
export function PriceChart({
  series,
  labels,
  t0,
  upto,
  total,
  roundDays,
  rounds,
  height = 230,
  compact,
  classes,
  focus: focusProp,
  onFocus,
  legend = true,
}: PriceChartProps) {
  const [focusLocal, setFocusLocal] = useState<number | null>(null);
  const focus = focusProp !== undefined ? focusProp : focusLocal;
  const setFocus = (k: number | null) => (onFocus ? onFocus(k) : setFocusLocal(k));
  const colors = series.map((_, k) => assetColor(classes?.[k], k));
  if (compact) {
    return (
      <div className="chart-compact">
        {legend && <div className="legend-icons">
          {series.map((_, k) => (
            <button
              key={k}
              className={`legend-icon ${focus === k ? "on" : ""}`}
              onClick={() => setFocus(focus === k ? null : k)}
              aria-label={t("{asset} çizgisini vurgula", { asset: labels?.[k] ?? k })}
              aria-pressed={focus === k}
              style={{ borderBottomColor: colors[k] }}
            >
              {classes?.[k] ? <ClassIcon assetClass={classes[k]} scale={2} /> : <span className="swatch" style={{ background: colors[k] }} />}
            </button>
          ))}
        </div>}
        <div className="chart-fill">
          <Chart series={series} t0={t0} upto={upto} total={total} roundDays={roundDays} rounds={rounds} focus={focus} colors={colors} height="100%" />
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="btn-row small" style={{ flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
        {series.map((_, k) => (
          <button
            key={k}
            className={`chip ${focus === k ? "on" : ""}`}
            onClick={() => setFocus(focus === k ? null : k)}
            aria-pressed={focus === k}
          >
            <span className="swatch" style={{ background: colors[k], marginRight: 6 }} />
            {labels?.[k] ?? "ABCDEFGH"[k]} {formatIdx(series[k][upto])}
          </button>
        ))}
      </div>
      <Chart series={series} t0={t0} upto={upto} total={total} roundDays={roundDays} rounds={rounds} focus={focus} colors={colors} height={height} />
      <div className="small muted center">{t("TL bazında, oyun başına göre değişim · sarı çizgiler = tur başları")}</div>
    </div>
  );
}

function Chart({
  series,
  t0,
  upto,
  total,
  roundDays,
  rounds,
  focus,
  colors,
  height,
}: {
  series: number[][];
  t0: number;
  upto: number;
  total: number;
  roundDays: number;
  rounds: number;
  focus: number | null;
  colors: string[];
  height: number | `${number}%`;
}) {
  const data = Array.from({ length: upto + 1 }, (_, i) => {
    const row: Record<string, number> = { i };
    series.forEach((s, k) => (row[`s${k}`] = s[i]));
    return row;
  });
  const visible = series.flatMap((s) => s.slice(0, upto + 1));
  const lo = Math.min(...visible);
  const hi = Math.max(...visible);
  const pad = Math.max(1, (hi - lo) * 0.04);
  const yTicks = niceTicks(lo - pad, hi + pad);
  // Eksen: geçmişin başı, ilk tur, ortadaki tur ve son gün (G0 gibi kodlar yerine okunur adlar)
  const mid = t0 + Math.floor(rounds / 2) * roundDays;
  const labels = new Map<number, string>([
    [0, t("Geçmiş")],
    [t0, t("Tur {n}", { n: 1 })],
    [mid, t("Tur {n}", { n: Math.floor(rounds / 2) + 1 })],
    [total - 1, t("Son")],
  ]);
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 14, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#2a3a9a" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="i"
            type="number"
            domain={[0, total - 1]}
            ticks={[...labels.keys()]}
            tickFormatter={(i: number) => labels.get(i) ?? ""}
            {...AXIS}
            interval={0}
            minTickGap={2}
          />
          <YAxis domain={[yTicks[0], yTicks[yTicks.length - 1]]} ticks={yTicks} {...AXIS} width={44} interval={0} tickFormatter={pctTick} />
          <ReferenceLine y={100} stroke="#9aa3d8" strokeDasharray="4 4" />
          {Array.from({ length: rounds }, (_, r) => t0 + r * roundDays)
            .filter((x) => x <= upto)
            .map((x) => (
              <ReferenceLine key={x} x={x} stroke="#ffd23f" strokeOpacity={0.25} />
            ))}
          {/* Bugün: verinin bittiği gün */}
          {upto < total - 1 && <ReferenceLine x={upto} stroke="#ffffff" strokeOpacity={0.6} strokeDasharray="3 3" />}
          {series.map((_, k) => (
            <Line
              key={k}
              dataKey={`s${k}`}
              type="linear"
              dot={false}
              stroke={colors[k]}
              strokeWidth={focus === k ? 4.5 : 3}
              strokeOpacity={focus === null || focus === k ? 1 : 0.15}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </>
  );
}

function formatIdx(v: number) {
  return trNumber(v, 1);
}

/** Portföy ve benchmark değer grafiği (oyun günleri). */
export function ValueChart({
  values,
  bench,
  total,
  roundDays = 5,
  height = 170,
}: {
  values: number[];
  bench: number[];
  total: number;
  roundDays?: number;
  height?: number | `${number}%`;
}) {
  const data = values.map((v, i) => ({ i, p: (v / values[0]) * 100, b: (bench[i] / bench[0]) * 100 }));
  const all = data.flatMap((d) => [d.p, d.b]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = Math.max(0.5, (hi - lo) * 0.05);
  const yTicks = niceTicks(lo - pad, hi + pad);
  const rounds = Math.round(total / roundDays);
  const half = Math.floor(rounds / 2);
  const labels = new Map<number, string>([
    [0, t("Başla")],
    [half * roundDays, t("Tur {n}", { n: half + 1 })],
    [total, t("Son")],
  ]);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#2a3a9a" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="i" type="number" domain={[0, total]} ticks={[...labels.keys()]} tickFormatter={(i: number) => labels.get(i) ?? ""} {...AXIS} interval={0} />
        <YAxis domain={[yTicks[0], yTicks[yTicks.length - 1]]} ticks={yTicks} {...AXIS} width={44} interval={0} tickFormatter={pctTick} />
        <ReferenceLine y={100} stroke="#6c74a8" strokeDasharray="4 4" />
        <Line dataKey="b" type="linear" dot={false} stroke="#9aa3d8" strokeWidth={2} strokeDasharray="5 4" isAnimationActive={false} />
        <Line dataKey="p" type="linear" dot={false} stroke="#ffd23f" strokeWidth={3.5} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
