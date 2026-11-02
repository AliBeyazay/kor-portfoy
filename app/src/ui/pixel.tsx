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

/* ---------- Dans eden Başkan (parodi): yumruklar sırayla inip kalkar, gövde iki yana sallanır ---------- */

const DANCE_BODY = [
  "......HHHHHHHH......",
  ".....HHHHHHHHHH.....",
  ".....HFFFFFFFFHH....",
  ".....FFEFFFFEFFF....",
  ".....FFFFFNFFFFF....",
  ".....FFFMMMMFFFF....",
  "......FFFFFFFFF.....",
  ".......FFFFFFF......",
  "....SSSSWWRWWSSSS...",
  "....SSSSWRRRWSSSS...",
  "....SSSSSRRRSSSSS...",
  "....SSSSSSRSSSSSS...",
  "....SSSSSSRSSSSSS...",
  "....SSSSSSSSSSSSS...",
  "....SSSSSSSSSSSSS...",
  ".....SSSSS.SSSSS....",
  ".....SSSS...SSSS....",
  ".....SSSS...SSSS....",
  ".....SSSS...SSSS....",
  "....KKKKK...KKKKK...",
];

type ArmPose = "up" | "mid" | "down";

/** Kol pikselleri (sol kol; sağ kol aynalanır): [satır, sütun, renk]. */
const ARM: Record<ArmPose, [number, number, string][]> = {
  // yumruk omuz üstünde, dirsek yanda
  up: [[8, 3, "S"], [9, 3, "S"], [9, 2, "S"], [8, 2, "S"], [7, 2, "S"], [6, 2, "S"], [5, 2, "F"], [5, 1, "F"], [4, 1, "F"], [4, 2, "F"]],
  // kol yanda bükük, yumruk göğüs hizasında
  mid: [[8, 3, "S"], [9, 3, "S"], [10, 3, "S"], [10, 2, "S"], [9, 2, "S"], [8, 1, "F"], [8, 2, "F"], [7, 1, "F"], [7, 2, "F"]],
  // yumruk bel hizasında aşağı çekilmiş
  down: [[8, 3, "S"], [9, 3, "S"], [10, 3, "S"], [11, 3, "S"], [11, 2, "S"], [12, 2, "S"], [13, 2, "F"], [13, 1, "F"], [14, 1, "F"], [14, 2, "F"]],
};

function danceFrame(left: ArmPose, right: ArmPose, sway: -1 | 0 | 1, mouthOpen: boolean): string[] {
  const W = DANCE_BODY[0].length;
  const rows = DANCE_BODY.map((r) => r.split(""));
  if (mouthOpen) rows[5][9] = rows[5][10] = "K";
  for (const [y, x, c] of ARM[left]) rows[y][x] = c;
  for (const [y, x, c] of ARM[right]) rows[y][W - 1 - x] = c; // sağ kol: aynalı
  // Gövde sallanması: tüm resmi bir piksel sola/sağa kaydır (2 piksel kenar payıyla)
  return rows.map((r) => {
    const line = ".." + r.join("") + "..";
    return sway === 0 ? line : sway < 0 ? line.slice(1) + "." : "." + line.slice(0, -1);
  });
}

/** 4 karelik dans döngüsü: sol yumruk yukarı → ortada → sağ yumruk yukarı → ortada. */
export const DANCE_FRAMES = [
  danceFrame("up", "down", -1, true),
  danceFrame("mid", "mid", 0, false),
  danceFrame("down", "up", 1, true),
  danceFrame("mid", "mid", 0, false),
];

/** Dans eden Başkan; hareket azaltma tercihinde durur. */
export function DancingPresident({ className, frameMs = 260 }: { className?: string; frameMs?: number }) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [f, setF] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setF((x) => (x + 1) % DANCE_FRAMES.length), frameMs);
    return () => clearInterval(id);
  }, [reduce, frameMs]);
  return <Sprite className={className} map={DANCE_FRAMES[f]} palette={PRESIDENT_PAL} scale={5} />;
}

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
  // BIST: "TR" harfleri (ABD borsasının yükselen çubuklarından ayrılsın)
  bist: {
    map: [
      "..........",
      "..........",
      ".TTT.RR...",
      "..T..R.R..",
      "..T..RR...",
      "..T..R.R..",
      "..T..R.R..",
      "..........",
    ],
    palette: { T: "#e8303a", R: "#e8303a" },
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

/** Gün batımında piksel şehir silüeti (rastgele binalar, özgün çizim). */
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
    // Ortada birkaç yüksek gökdelen (anten ışıklı)
    for (const [gx, gw, gh] of [
      [48, 8, 34],
      [60, 7, 40],
      [72, 9, 30],
    ]) {
      out.push(<rect key={`g${gx}`} x={gx} y={H - gh} width={gw} height={gh} />);
      out.push(<rect key={`ga${gx}`} x={gx + Math.floor(gw / 2)} y={H - gh - 4} width={1} height={4} />);
      out.push(<rect key={`gl${gx}`} x={gx + Math.floor(gw / 2)} y={H - gh - 5} width={1} height={1} fill="#e8303a" />);
      for (let wy = H - gh + 3; wy < H - 3; wy += 4) {
        if ((wy + gx) % 3 !== 0) out.push(<rect key={`gw${gx}-${wy}`} x={gx + 2} y={wy} width={1} height={1} fill="#ffd23f" />);
      }
    }
    return out;
  }, []);
  return (
    <svg className="skyline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" shapeRendering="crispEdges" fill="#0b0b1e" aria-hidden>
      {shapes}
    </svg>
  );
}

/** Gece Beyaz Saray (kuzey cephesi): sütunlu giriş, üçgen alınlık, dalgalanan bayrak. Özgün piksel çizim. */
export function WhiteHouse() {
  const W = 128;
  const H = 64;
  const wall = "#e8eaf2";
  const shade = "#c3c8d8";
  const win = (x: number, y: number, lit: boolean) => <rect key={`w${x}-${y}`} x={x} y={y} width={3} height={5} fill={lit ? "#ffd23f" : "#2a3a6a"} />;
  const wings: JSX.Element[] = [];
  [18, 24, 30, 36, 88, 94, 100, 106].forEach((x, i) => {
    wings.push(win(x, 36, i % 3 === 0));
    wings.push(win(x, 46, i % 3 === 1));
  });
  return (
    <svg className="whitehouse" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" shapeRendering="crispEdges" aria-hidden>
      {/* çimen ve ağaçlar */}
      <rect x={0} y={56} width={W} height={8} fill="#0e3a1a" />
      {[4, 116].map((x) => (
        <g key={x} fill="#0b2a12">
          <rect x={x} y={40} width={8} height={16} />
          <rect x={x - 2} y={44} width={12} height={8} />
        </g>
      ))}
      {/* ana bina */}
      <rect x={14} y={32} width={100} height={24} fill={wall} />
      <rect x={12} y={30} width={104} height={2} fill={shade} />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={`b${i}`} x={13 + i * 4} y={28} width={2} height={2} fill={shade} />
      ))}
      <rect x={30} y={24} width={2} height={4} fill={shade} />
      <rect x={96} y={24} width={2} height={4} fill={shade} />
      {wings}
      {/* sütunlu giriş ve alınlık */}
      <rect x={46} y={32} width={36} height={24} fill="#d9dce8" />
      <polygon points="44,32 64,20 84,32" fill="#f4f5fa" />
      <polygon points="50,30 64,23 78,30" fill={shade} />
      {[48, 54, 60, 66, 72, 78].map((x) => (
        <rect key={`c${x}`} x={x} y={32} width={3} height={24} fill="#ffffff" />
      ))}
      <rect x={62} y={46} width={4} height={10} fill="#3a2a1a" />
      <rect x={44} y={55} width={40} height={2} fill={shade} />
      {/* bayrak direği ve dalgalanan bayrak */}
      <rect x={64} y={6} width={1} height={14} fill="#9aa3b5" />
      <g className="wave" style={{ transformOrigin: "65px 7px" }}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={65} y={7 + i * 1.5} width={12} height={1.5} fill={i % 2 ? "#fff" : "#e8303a"} />
        ))}
        <rect x={65} y={7} width={4} height={3} fill="#1c2fa0" />
      </g>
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
