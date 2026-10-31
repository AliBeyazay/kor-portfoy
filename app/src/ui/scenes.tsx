/**
 * Tur geçişlerinde kullanılan 8-bit sahneler (özgün çizimler, SVG + CSS animasyon).
 * Her oyunda sahnelerin sırası oyunun tohumundan karıştırılır.
 */
import { useMemo, type ReactNode } from "react";
import { cyrb53 } from "../engine";
import { mulberry32 } from "../engine/rng";

const W = 128;
const H = 228;

function Frame({ children, bg }: { children: ReactNode; bg: string }) {
  return (
    <svg className="scene-layer" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden>
      <rect width={W} height={H} fill={bg} />
      {children}
    </svg>
  );
}

/* ---------- 1. Borsa salonu: kayan mum grafiği ve kur panosu ---------- */
function TradingFloor() {
  const candles = useMemo(() => {
    const r = mulberry32(11);
    let p = 70;
    return Array.from({ length: 64 }, (_, i) => {
      const o = p;
      const c = Math.max(20, Math.min(120, p + (r() - 0.47) * 12));
      p = c;
      return { x: i * 4, o, c, hi: Math.max(o, c) + r() * 5, lo: Math.min(o, c) - r() * 5 };
    });
  }, []);
  const y = (v: number) => 150 - v;
  const draw = (dx: number) =>
    candles.map((k) => (
      <g key={`${dx}-${k.x}`}>
        <rect x={k.x + dx + 1} y={y(k.hi)} width={1} height={k.hi - k.lo} fill="#9aa3d8" />
        <rect x={k.x + dx} y={y(Math.max(k.o, k.c))} width={3} height={Math.max(1, Math.abs(k.c - k.o))} fill={k.c >= k.o ? "#4be36b" : "#e8303a"} />
      </g>
    ));
  return (
    <Frame bg="#04210f">
      {Array.from({ length: 13 }, (_, i) => (
        <rect key={i} x={0} y={i * 16} width={W} height={1} fill="#0d4a24" />
      ))}
      <g className="scroll-x">
        {draw(0)}
        {draw(256)}
      </g>
      <rect x={0} y={170} width={W} height={58} fill="#000" />
      {["XAU ▲", "BTC ▼", "BRT ▲", "BIST ▲", "USD ▼", "SPX ▲"].map((t, i) => (
        <text key={t} x={4 + (i % 3) * 42} y={186 + Math.floor(i / 3) * 16} fill={t.endsWith("▲") ? "#4be36b" : "#e8303a"} fontSize={9} fontFamily="VT323, monospace" className="blink-slow" style={{ animationDelay: `${i * 0.3}s` }}>
          {t}
        </text>
      ))}
      {/* masa siluetleri */}
      {[6, 46, 86].map((x) => (
        <g key={x} fill="#020d06">
          <rect x={x} y={160} width={34} height={10} />
          <rect x={x + 4} y={150} width={12} height={10} />
          <rect x={x + 19} y={150} width={12} height={10} />
        </g>
      ))}
    </Frame>
  );
}

/* ---------- 2. Gece Manhattan: gökdelenler ve yanıp sönen pencereler ---------- */
function NightCity() {
  const { buildings, stars } = useMemo(() => {
    const r = mulberry32(22);
    const b: { x: number; w: number; h: number; lit: { x: number; y: number; blink: boolean }[] }[] = [];
    let x = 0;
    while (x < W) {
      const w = 10 + Math.floor(r() * 12);
      const h = 50 + Math.floor(r() * 120);
      const lit = [];
      for (let wy = H - h + 4; wy < H - 4; wy += 5) {
        for (let wx = x + 2; wx < x + w - 2; wx += 3) {
          if (r() < 0.35) lit.push({ x: wx, y: wy, blink: r() < 0.15 });
        }
      }
      b.push({ x, w, h, lit });
      x += w + 1;
    }
    const s = Array.from({ length: 30 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * 60) }));
    return { buildings: b, stars: s };
  }, []);
  return (
    <Frame bg="#070a24">
      <rect y={60} width={W} height={60} fill="#0d1238" />
      {stars.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={1} height={1} fill="#fff" className="blink-slow" style={{ animationDelay: `${(i % 7) * 0.4}s` }} />
      ))}
      <circle cx={100} cy={30} r={10} fill="#f4efc8" />
      <circle cx={104} cy={27} r={9} fill="#070a24" />
      {buildings.map((b) => (
        <g key={b.x}>
          <rect x={b.x} y={H - b.h} width={b.w} height={b.h} fill="#141a3c" />
          {b.lit.map((l, i) => (
            <rect key={i} x={l.x} y={l.y} width={1} height={2} fill="#ffd23f" className={l.blink ? "blink-slow" : undefined} />
          ))}
        </g>
      ))}
    </Frame>
  );
}

/* ---------- 3. Petrol sahası: gün batımında sallanan pompalar ---------- */
function PumpJack({ x, delay }: { x: number; delay: string }) {
  return (
    <g>
      <rect x={x - 12} y={176} width={30} height={4} fill="#1a0d06" />
      <polygon points={`${x - 6},176 ${x},150 ${x + 6},176`} fill="#2a160a" />
      <g className="nod" style={{ transformOrigin: `${x}px 150px`, animationDelay: delay }}>
        <rect x={x - 20} y={148} width={32} height={4} fill="#2a160a" />
        <rect x={x - 24} y={144} width={6} height={12} fill="#2a160a" />
        <rect x={x - 22} y={156} width={1} height={20} fill="#2a160a" />
      </g>
      <rect x={x + 10} y={164} width={6} height={12} fill="#2a160a" />
    </g>
  );
}

function OilField() {
  return (
    <Frame bg="#2b1055">
      {[
        ["#4a1660", 40],
        ["#7a1f5c", 70],
        ["#b8344a", 95],
        ["#e8603a", 115],
        ["#ff9a2a", 130],
        ["#ffd23f", 140],
      ].map(([c, y]) => (
        <rect key={c as string} y={y as number} width={W} height={20} fill={c as string} />
      ))}
      <circle cx={64} cy={146} r={16} fill="#fff1a8" />
      <rect y={150} width={W} height={H - 150} fill="#c98a3a" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={(i * 23) % W} y={190 + (i % 3) * 10} width={18} height={1} fill="#a86c28" />
      ))}
      {/* sondaj kulesi */}
      <g fill="#1a0d06">
        <polygon points="104,176 112,110 120,176 117,176 112,124 107,176" />
        {[130, 145, 160].map((yy) => (
          <rect key={yy} x={107} y={yy} width={10} height={1} />
        ))}
      </g>
      <PumpJack x={30} delay="0s" />
      <PumpJack x={70} delay="0.6s" />
    </Frame>
  );
}

/* ---------- 4. Altın kasası ---------- */
function GoldVault() {
  const bars = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const x = 30 + i * 18 + row * 9;
      const y = 200 - row * 10;
      bars.push(
        <g key={`${row}-${i}`}>
          <polygon points={`${x},${y + 8} ${x + 3},${y} ${x + 15},${y} ${x + 18},${y + 8}`} fill="#d99a00" />
          <rect x={x + 4} y={y + 1} width={10} height={2} fill="#ffe680" />
        </g>,
      );
    }
  }
  return (
    <Frame bg="#2a2f3a">
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={0} y={i * 24} width={W} height={1} fill="#353b48" />
      ))}
      <circle cx={64} cy={90} r={46} fill="#5a6070" />
      <circle cx={64} cy={90} r={40} fill="#9aa3b5" />
      <circle cx={64} cy={90} r={32} fill="#7c8496" />
      <circle cx={64} cy={90} r={8} fill="#4a5060" />
      <g className="spin-slow" style={{ transformOrigin: "64px 90px" }}>
        {[0, 60, 120].map((a) => (
          <rect key={a} x={62} y={64} width={4} height={52} fill="#c8cdd8" transform={`rotate(${a} 64 90)`} />
        ))}
      </g>
      {[24, 104].map((x) => (
        <rect key={x} x={x - 2} y={40} width={4} height={100} fill="#3a404e" />
      ))}
      {bars}
      {[
        [40, 186],
        [70, 176],
        [92, 192],
        [56, 168],
      ].map(([x, y], i) => (
        <g key={i} className="blink-slow" style={{ animationDelay: `${i * 0.5}s` }} fill="#fff">
          <rect x={x} y={y - 2} width={1} height={5} />
          <rect x={x - 2} y={y} width={5} height={1} />
        </g>
      ))}
    </Frame>
  );
}

/* ---------- 5. Kripto ekranı: akan semboller ---------- */
function CryptoRain() {
  const cols = useMemo(() => {
    const r = mulberry32(55);
    const glyphs = "01₿Ξ$#%";
    return Array.from({ length: 14 }, (_, i) => ({
      x: 2 + i * 9,
      dur: 3 + r() * 4,
      delay: -r() * 6,
      chars: Array.from({ length: 30 }, () => glyphs[Math.floor(r() * glyphs.length)]),
      color: r() < 0.5 ? "#4be36b" : "#b38bff",
    }));
  }, []);
  return (
    <Frame bg="#05010d">
      {cols.map((c) => (
        <g key={c.x} className="fall" style={{ animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
          {c.chars.map((ch, j) => (
            <text key={j} x={c.x} y={j * 8} fill={c.color} fontSize={7} fontFamily="VT323, monospace" opacity={1 - j / 34}>
              {ch}
            </text>
          ))}
        </g>
      ))}
      <circle cx={64} cy={160} r={22} fill="#c96a00" />
      <circle cx={64} cy={160} r={18} fill="#ff9f1f" />
      <text x={64} y={170} textAnchor="middle" fontSize={28} fill="#fff3c8" fontFamily="VT323, monospace">
        ₿
      </text>
    </Frame>
  );
}

/* ---------- 6. Başkanlık sarayı: projektörler ve dalgalanan bayrak ---------- */
function Palace() {
  return (
    <Frame bg="#0a0f30">
      <rect y={100} width={W} height={60} fill="#121a48" />
      <g className="sweep" style={{ transformOrigin: "20px 228px" }}>
        <polygon points="18,228 22,228 60,0 40,0" fill="#fff" opacity={0.08} />
      </g>
      <g className="sweep" style={{ transformOrigin: "108px 228px", animationDelay: "-2s" }}>
        <polygon points="106,228 110,228 90,0 70,0" fill="#fff" opacity={0.08} />
      </g>
      {/* kubbe ve bayrak */}
      <circle cx={64} cy={112} r={18} fill="#d8dbe6" />
      <rect x={46} y={112} width={36} height={8} fill="#d8dbe6" />
      <rect x={63} y={72} width={2} height={24} fill="#9aa3b5" />
      <g className="wave" style={{ transformOrigin: "65px 74px" }}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={65} y={74 + i * 2} width={14} height={2} fill={i % 2 ? "#fff" : "#e8303a"} />
        ))}
        <rect x={65} y={74} width={5} height={4} fill="#1c2fa0" />
      </g>
      {/* ana bina */}
      <polygon points="20,140 64,120 108,140" fill="#eceef4" />
      <rect x={20} y={140} width={88} height={6} fill="#c8ccd8" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={24 + i * 11} y={146} width={5} height={40} fill="#f4f5fa" />
      ))}
      <rect x={16} y={186} width={96} height={8} fill="#c8ccd8" />
      <rect y={194} width={W} height={H - 194} fill="#0e3a1a" />
      {[10, 30, 98, 118].map((x) => (
        <g key={x}>
          <rect x={x - 4} y={184} width={8} height={10} fill="#0b2a12" />
        </g>
      ))}
    </Frame>
  );
}

/* ---------- 7. Kapalıçarşı: kemerler, lambalar, kuyumcu vitrinleri ---------- */
function GrandBazaar() {
  const arches = [0, 1, 2, 3];
  return (
    <Frame bg="#2a1408">
      {/* tavan kemerleri */}
      {arches.map((i) => {
        const x = i * 32;
        return (
          <g key={i}>
            <rect x={x} y={0} width={32} height={70} fill={i % 2 ? "#5a2d14" : "#6b3818"} />
            {Array.from({ length: 16 }, (_, k) => {
              const hh = Math.round(Math.sqrt(256 - (k - 8) * (k - 8)) * 2);
              return <rect key={k} x={x + k * 2} y={70 - hh} width={2} height={hh} fill={k % 4 < 2 ? "#e8d0a0" : "#c84a2a"} />;
            })}
            <rect x={x} y={70} width={32} height={4} fill="#3a1c0a" />
          </g>
        );
      })}
      {/* asılı lambalar */}
      {[16, 48, 80, 112].map((x, i) => (
        <g key={x} className="sway" style={{ transformOrigin: `${x}px 74px`, animationDelay: `${i * 0.3}s` }}>
          <rect x={x} y={74} width={1} height={16} fill="#1a0d06" />
          <rect x={x - 4} y={90} width={9} height={8} fill={["#e8303a", "#3fd0ff", "#4be36b", "#ffd23f"][i]} />
          <rect x={x - 2} y={98} width={5} height={2} fill="#ffd23f" />
        </g>
      ))}
      {/* dükkanlar */}
      {[4, 68].map((x) => (
        <g key={x}>
          <rect x={x} y={110} width={56} height={70} fill="#3a1c0a" />
          <rect x={x + 4} y={116} width={48} height={40} fill="#1a0d06" />
          {Array.from({ length: 6 }, (_, k) => (
            <g key={k}>
              <rect x={x + 8 + (k % 3) * 15} y={122 + Math.floor(k / 3) * 16} width={10} height={4} fill="#ffd23f" />
              <rect x={x + 9 + (k % 3) * 15} y={122 + Math.floor(k / 3) * 16} width={4} height={1} fill="#fff7c8" />
            </g>
          ))}
          <rect x={x + 4} y={160} width={48} height={6} fill="#c84a2a" />
          <g className="blink-slow" fill="#fff">
            <rect x={x + 20} y={128} width={1} height={3} />
            <rect x={x + 19} y={129} width={3} height={1} />
          </g>
        </g>
      ))}
      <rect y={180} width={W} height={H - 180} fill="#8a5a30" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={i * 16} y={180} width={1} height={H - 180} fill="#6b4422" />
      ))}
    </Frame>
  );
}

/* ---------- 8. Açık denizde petrol tankeri ---------- */
function Tanker() {
  return (
    <Frame bg="#7ec8f0">
      <rect y={60} width={W} height={50} fill="#a8dcf8" />
      <circle cx={100} cy={40} r={12} fill="#fff1a8" />
      {[
        [10, 30],
        [50, 50],
        [80, 20],
      ].map(([x, y]) => (
        <g key={x} fill="#fff" className="drift" style={{ animationDelay: `${-x / 10}s` }}>
          <rect x={x} y={y} width={18} height={4} />
          <rect x={x + 4} y={y - 3} width={10} height={3} />
        </g>
      ))}
      <rect y={120} width={W} height={H - 120} fill="#1a4a8a" />
      {/* tanker */}
      <g className="sail">
        <polygon points="14,150 118,150 110,166 22,166" fill="#2a2a2a" />
        <rect x={20} y={150} width={92} height={3} fill="#e8303a" />
        <rect x={86} y={130} width={20} height={20} fill="#e6e6e6" />
        <rect x={89} y={134} width={14} height={3} fill="#1a4a8a" />
        <rect x={98} y={120} width={4} height={10} fill="#2a2a2a" />
        {[28, 44, 60].map((x) => (
          <rect key={x} x={x} y={144} width={12} height={6} fill="#5a6070" />
        ))}
      </g>
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={(i * 23) % W} y={124 + (i % 6) * 16} width={10} height={1} fill="#6aa8e0" className="wave-line" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </Frame>
  );
}

export const SCENES: { name: string; Comp: () => JSX.Element }[] = [
  { name: "BORSA SALONU", Comp: TradingFloor },
  { name: "GECE, MANHATTAN", Comp: NightCity },
  { name: "PETROL SAHASI", Comp: OilField },
  { name: "ALTIN KASASI", Comp: GoldVault },
  { name: "KRİPTO EKRANI", Comp: CryptoRain },
  { name: "BAŞKANLIK SARAYI", Comp: Palace },
  { name: "KAPALIÇARŞI", Comp: GrandBazaar },
  { name: "AÇIK DENİZ, PETROL TANKERİ", Comp: Tanker },
];

/** Oyunun tohumundan sahne sırası (her oyunda farklı, aynı oyunda sabit). */
export function sceneOrder(seed: string): number[] {
  const r = mulberry32(cyrb53(`sahne:${seed}`));
  const idx = SCENES.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

export function Scene({ index }: { index: number }) {
  const { Comp } = SCENES[((index % SCENES.length) + SCENES.length) % SCENES.length];
  return <Comp />;
}
