import { useEffect, useMemo, useState } from "react";

/** Karakter haritasından piksel sprite çizer. "." = boş. */
export function Sprite({ map, palette, scale = 6, className }: { map: string[]; palette: Record<string, string>; scale?: number; className?: string }) {
  const w = map[0].length;
  const h = map.length;
  const rects = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = map[y][x];
      if (c !== "." && palette[c]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={palette[c]} />);
    }
  }
  return (
    <svg className={className} width={w * scale} height={h * scale} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {rects}
    </svg>
  );
}

export const BULL = [
  "................",
  "..W..........W..",
  "..WW........WW..",
  "...WBBBBBBBBW...",
  "...BBBBBBBBBB...",
  "..BBEBBBBBBEBB..",
  "..BBBBBBBBBBBB..",
  "...BBBNNNNBBB...",
  "....BBNKKNBB....",
  "....BBBNNBBB....",
  ".....BBBBBB.....",
  "......BBBB......",
];
export const BULL_PAL = { W: "#fff3c8", B: "#4be36b", E: "#000", N: "#ffb3c8", K: "#7a2040" };

export const BEAR = [
  "................",
  "..BB........BB..",
  ".BDDB......BDDB.",
  ".BBBBBBBBBBBBBB.",
  "..BBBBBBBBBBBB..",
  "..BBEBBBBBBEBB..",
  "..BBBBBBBBBBBB..",
  "...BBBMMMMBBB...",
  "...BBMMKKMMBB...",
  "....BBMMMMBB....",
  ".....BBBBBB.....",
  "......BBBB......",
];
export const BEAR_PAL = { B: "#e8303a", D: "#ff8a90", E: "#000", M: "#ffd0b0", K: "#000" };

export const OWL = [
  "................",
  "...O........O...",
  "...OOOOOOOOOO...",
  "..OOWWWOOWWWOO..",
  "..OWWEWOOWEWWO..",
  "..OOWWWOOWWWOO..",
  "..OOOOOYYOOOOO..",
  "..OOOOOYYOOOOO..",
  "...OOFFFFFFOO...",
  "...OOFFFFFFOO...",
  "....OOOOOOOO....",
  ".....Y....Y.....",
];
export const OWL_PAL = { O: "#c9a06a", W: "#fff", E: "#000", Y: "#ffd23f", F: "#f0dcb4" };

/** Kürsüde konuşan başkan (parodi karikatür). İki kare: ağız kapalı / açık. */
const PRESIDENT_TOP = [
  "....HHHHHHHH....",
  "..HHHHHHHHHHHH..",
  ".HHHHHHHHHHHHHH.",
  ".HHFFFFFFFFFHHH.",
  "..FFEEFFFFEEFF..",
  "..FFFFFFFFFFFF..",
  "..FFFFFNNFFFFF..",
];
const PRESIDENT_BOTTOM = [
  "...FFFFFFFFFF...",
  "....FFFFFFFF....",
  "..SSSWWRRWWSSS..",
  ".SSSSWWRRWWSSSS.",
  ".SSSSSWRRWSSSSS.",
  ".SSSSSSRRSSSSSS.",
  "PPPPPPPPPPPPPPPP",
  ".PBBBBBBBBBBBBP.",
  ".PBWWWWWWWWWWBP.",
  ".PRRRRRRRRRRRRP.",
  ".PWWWWWWWWWWWWP.",
  ".PRRRRRRRRRRRRP.",
];
export const PRESIDENT_CLOSED = [...PRESIDENT_TOP, "..FFFMMMMMMFFF..", ...PRESIDENT_BOTTOM];
export const PRESIDENT_OPEN = [...PRESIDENT_TOP, "..FFMKKKKKKMFF..", ...PRESIDENT_BOTTOM];
export const PRESIDENT_PAL = {
  H: "#f5c542",
  F: "#ffb07a",
  E: "#1a1a1a",
  N: "#e08a5a",
  M: "#c0504a",
  K: "#3a0a0a",
  S: "#1c2a5a",
  W: "#ffffff",
  R: "#e8303a",
  P: "#8a5a2a",
  B: "#1c2fa0",
};

/** Varlık türü ikonları (10×8). */
export const CLASS_ICONS: Record<string, { map: string[]; palette: Record<string, string> }> = {
  hisse: {
    map: [
      "........G.",
      "......G.G.",
      "....G.G.G.",
      "....G.G.G.",
      "..R.G.G.G.",
      "..R.G.G.G.",
      "R.R.G.G.G.",
      "WWWWWWWWWW",
    ],
    palette: { G: "#4be36b", R: "#e8303a", W: "#d8dcf8" },
  },
  altin: {
    map: [
      "..........",
      "...YYYY...",
      "..YWYYYY..",
      ".YYYYYYYY.",
      "YOOOOOOOOY",
      "YOOOOOOOOY",
      "OOOOOOOOOO",
      "..........",
    ],
    palette: { Y: "#ffd23f", W: "#fff7c8", O: "#d99a00" },
  },
  tahvil: {
    map: [
      ".WWWWWW...",
      ".WKKKKWW..",
      ".WWWWWWW..",
      ".WKKKKKW..",
      ".WWWWWWW..",
      ".WKKKWRW..",
      ".WWWWRRW..",
      ".WWWWWWW..",
    ],
    palette: { W: "#f4f4f4", K: "#5560a8", R: "#e8303a" },
  },
  kripto: {
    map: [
      "..OOOOOO..",
      ".OYYYYYYO.",
      "OYYKKKYYYO",
      "OYYKYYKYYO",
      "OYYKKKYYYO",
      "OYYKYYKYYO",
      ".OYKKKYYO.",
      "..OOOOOO..",
    ],
    palette: { O: "#c96a00", Y: "#ff9f1f", K: "#fff3c8" },
  },
  petrol: {
    map: [
      "..KKKKKK..",
      ".KRRRRRRK.",
      ".KKKKKKKK.",
      ".KRRWRRRK.",
      ".KRWWWRRK.",
      ".KKKKKKKK.",
      ".KRRRRRRK.",
      "..KKKKKK..",
    ],
    palette: { K: "#1a1a1a", R: "#3a6ad8", W: "#ffd23f" },
  },
  doviz: {
    map: [
      "..........",
      "GGGGGGGGGG",
      "GLLLLLLLLG",
      "GLLGGGGLLG",
      "GLLGLLGLLG",
      "GLLGGGGLLG",
      "GLLLLLLLLG",
      "GGGGGGGGGG",
    ],
    palette: { G: "#2f9e4f", L: "#9ff0b4" },
  },
  // BIST: kırmızı zemin üzerinde ay-yıldız (ABD borsasının yükselen çubuklarından ayrılsın)
  bist: {
    map: [
      "RRRRRRRRRR",
      "RRWWWRRRRR",
      "RWWRRRRRRR",
      "RWRRRRRWRR",
      "RWRRRRWWWR",
      "RWWRRRWRWR",
      "RRWWWRRRRR",
      "RRRRRRRRRR",
    ],
    palette: { R: "#e30a17", W: "#ffffff" },
  },
  // Buğday başağı (tarım/gıda emtiası)
  emtia: {
    map: [
      "....Y.....",
      "...YYY....",
      "..Y.Y.Y...",
      "...YYY....",
      "..Y.Y.Y...",
      "...YYY..L.",
      "....G..LL.",
      "....GGGL..",
    ],
    palette: { Y: "#f0c050", G: "#6fbf4a", L: "#4c9a3a" },
  },
};

/** Varlığın ikonu: hisselerde BIST ile ABD borsası ayrı ikon alır, diğerlerinde tür ikonu. */
export function iconKey(a: { assetClass: string; costProfile: string }): string {
  return a.costProfile === "bist_hisse" ? "bist" : a.assetClass;
}

export function ClassIcon({ assetClass, scale = 3 }: { assetClass: string; scale?: number }) {
  const icon = CLASS_ICONS[assetClass];
  return icon ? <Sprite map={icon.map} palette={icon.palette} scale={scale} /> : null;
}

/** Gün batımında piksel şehir silüeti (kubbe + minare motifli, özgün çizim). */
export function Skyline() {
  const W = 128;
  const H = 46;
  const shapes = useMemo(() => {
    const out: JSX.Element[] = [];
    let x = 0;
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    while (x < W) {
      const w = 4 + Math.floor(rnd() * 7);
      const h = 8 + Math.floor(rnd() * 16);
      out.push(<rect key={`b${x}`} x={x} y={H - h} width={w} height={h} />);
      if (rnd() > 0.6) out.push(<rect key={`w${x}`} x={x + 1} y={H - h + 3} width={1} height={1} fill="#ffd23f" />);
      x += w;
    }
    // kubbeli yapı ve minareler
    const dome = (cx: number, r: number, base: number) => {
      for (let i = -r; i <= r; i++) {
        const hh = Math.round(Math.sqrt(r * r - i * i));
        out.push(<rect key={`d${cx}-${i}`} x={cx + i} y={base - hh} width={1} height={hh + 1} />);
      }
    };
    out.push(<rect key="m-base" x={44} y={H - 20} width={40} height={20} />);
    dome(64, 12, H - 20);
    dome(50, 6, H - 20);
    dome(78, 6, H - 20);
    for (const mx of [40, 87]) {
      out.push(<rect key={`mi${mx}`} x={mx} y={H - 40} width={2} height={40} />);
      out.push(<rect key={`mt${mx}`} x={mx} y={H - 43} width={1} height={3} />);
      out.push(<rect key={`mb${mx}`} x={mx - 1} y={H - 30} width={4} height={1} />);
    }
    out.push(<rect key="spire" x={64} y={H - 36} width={1} height={4} />);
    return out;
  }, []);
  return (
    <svg className="skyline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" shapeRendering="crispEdges" fill="#0b0b1e" aria-hidden>
      {shapes}
    </svg>
  );
}

export function Stars({ count = 24 }: { count?: number }) {
  const stars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        top: `${(i * 53) % 30}%`,
        delay: `${(i % 6) * 0.4}s`,
      })),
    [count],
  );
  return (
    <div className="stars" aria-hidden>
      {stars.map((s, i) => (
        <i key={i} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
      ))}
    </div>
  );
}

/** Metni harf harf yazar. */
export function Typewriter({ text, speed = 18 }: { text: string; speed?: number }) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) return;
    setN(0);
    const id = setInterval(() => setN((k) => (k >= text.length ? (clearInterval(id), k) : k + 2)), speed);
    return () => clearInterval(id);
  }, [text, speed, reduce]);
  return <div className="typewriter">{text.slice(0, n)}{n < text.length && <span className="blink">█</span>}</div>;
}

/** Sayıyı hedefe doğru adım adım saydırır. */
export function useCountUp(target: number, ms = 900): number {
  const [v, setV] = useState(target);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setV(target);
    const steps = 18;
    let i = 0;
    const from = 0;
    const id = setInterval(() => {
      i++;
      setV(i >= steps ? target : from + ((target - from) * i) / steps);
      if (i >= steps) clearInterval(id);
    }, ms / steps);
    return () => clearInterval(id);
  }, [target, ms]);
  return v;
}

/** Açık bir üst panel (ör. ayarlar) varken ekranın Enter kısayolu çalışmaz. */
export const enterKeyGate = { blocked: 0 };

/** Enter tuşunu birincil eyleme bağlar. */
export function useEnterKey(action: (() => void) | null) {
  useEffect(() => {
    if (!action) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !enterKeyGate.blocked && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [action]);
}
