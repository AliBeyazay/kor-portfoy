import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ClassIcon } from "./pixel";

export const SLOT_COLORS = ["var(--c-a)", "var(--c-b)", "var(--c-c)", "var(--c-d)", "var(--c-e)", "var(--c-f)", "var(--c-g)", "var(--c-h)"];
const HEX = ["#ffd23f", "#3fd0ff", "#ff6fae", "#4be36b", "#ff8a1f", "#b38bff", "#e6e6e6", "#c8a26a"];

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
}

/** Varlık fiyat grafiği. Gelecek günler boş bırakılır; tarih yok, sadece "G" (gün) etiketi. */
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
}: PriceChartProps) {
  const [focusLocal, setFocusLocal] = useState<number | null>(null);
  const focus = focusProp !== undefined ? focusProp : focusLocal;
  const setFocus = (k: number | null) => (onFocus ? onFocus(k) : setFocusLocal(k));
  if (compact) {
    return (
      <div className="chart-compact">
        <div className="legend-icons">
          {series.map((_, k) => (
            <button
              key={k}
              className={`legend-icon ${focus === k ? "on" : ""}`}
              onClick={() => setFocus(focus === k ? null : k)}
              aria-label={`${labels?.[k] ?? k} çizgisini vurgula`}
              aria-pressed={focus === k}
              style={{ borderBottomColor: HEX[k] }}
            >
              {classes?.[k] ? <ClassIcon assetClass={classes[k]} scale={2} /> : <span className="swatch" style={{ background: HEX[k] }} />}
            </button>
          ))}
        </div>
        <div className="chart-fill">
          <Chart series={series} t0={t0} upto={upto} total={total} roundDays={roundDays} rounds={rounds} focus={focus} height="100%" />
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
            <span className="swatch" style={{ background: HEX[k], marginRight: 6 }} />
            {labels?.[k] ?? "ABCDEFGH"[k]} {formatIdx(series[k][upto])}
          </button>
        ))}
      </div>
      <Chart series={series} t0={t0} upto={upto} total={total} roundDays={roundDays} rounds={rounds} focus={focus} height={height} />
      <div className="small muted center">TL bazında, ilk karar günü = 100 · sarı çizgiler = tur başları</div>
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
  height,
}: {
  series: number[][];
  t0: number;
  upto: number;
  total: number;
  roundDays: number;
  rounds: number;
  focus: number | null;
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
  const pad = Math.max(1, (hi - lo) * 0.08);
  const ticks = [0, t0, total - 1];
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 6, right: 18, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="#2a3a9a" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="i"
            type="number"
            domain={[0, total - 1]}
            ticks={ticks}
            tickFormatter={(i: number) => (i === t0 ? "G0" : `G${i - t0 > 0 ? "+" : ""}${i - t0}`)}
            stroke="#6c74a8"
            interval={0}
            minTickGap={2}
          />
          <YAxis domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} stroke="#6c74a8" tickCount={5} allowDecimals={false} />
          <ReferenceLine y={100} stroke="#6c74a8" strokeDasharray="4 4" />
          {Array.from({ length: rounds }, (_, r) => t0 + r * roundDays)
            .filter((x) => x <= upto)
            .map((x) => (
              <ReferenceLine key={x} x={x} stroke="#ffd23f" strokeOpacity={0.35} />
            ))}
          {series.map((_, k) => (
            <Line
              key={k}
              dataKey={`s${k}`}
              type="linear"
              dot={false}
              stroke={HEX[k]}
              strokeWidth={focus === k ? 4 : 2.5}
              strokeOpacity={focus === null || focus === k ? 1 : 0.18}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </>
  );
}

function formatIdx(v: number) {
  return v.toFixed(1).replace(".", ",");
}

/** Portföy ve benchmark değer grafiği (oyun günleri). */
export function ValueChart({
  values,
  bench,
  total,
  height = 170,
}: {
  values: number[];
  bench: number[];
  total: number;
  height?: number | `${number}%`;
}) {
  const data = values.map((v, i) => ({ i, p: (v / values[0]) * 100, b: (bench[i] / bench[0]) * 100 }));
  const all = data.flatMap((d) => [d.p, d.b]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = Math.max(0.5, (hi - lo) * 0.1);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
        <CartesianGrid stroke="#2a3a9a" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="i" type="number" domain={[0, total]} ticks={Array.from({ length: Math.floor(total / 10) + 1 }, (_, i) => i * 10)} stroke="#6c74a8" />
        <YAxis domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} stroke="#6c74a8" allowDecimals={false} />
        <ReferenceLine y={100} stroke="#6c74a8" strokeDasharray="4 4" />
        <Line dataKey="b" type="linear" dot={false} stroke="#9aa3d8" strokeWidth={2} strokeDasharray="5 4" isAnimationActive={false} />
        <Line dataKey="p" type="linear" dot={false} stroke="#ffd23f" strokeWidth={3.5} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
