/**
 * 8-bit ses efektleri. Ses dosyası yok: her efekt Web Audio ile kare/üçgen dalga ve gürültüden
 * anında üretilir (lisans gerektirmez, çevrimdışı çalışır).
 *
 * Tarayıcılar sesi ancak bir dokunuştan sonra açar; ilk dokunuşta ses motoru hazırlanır
 * (`installSoundUnlock`, main.tsx çağırır). Ses ayarı cihazda saklanır, varsayılan açıktır.
 */
import { useEffect, useState } from "react";

const KEY = "bdk.sound";
/** Genel ses seviyesi (efektlerin kendi seviyeleriyle çarpılır). */
const MASTER = 1;
let enabled = readSetting();
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

function readSetting(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function soundEnabled() {
  return enabled;
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* gizli sekme vb.: ayar yalnızca bu oturumda geçerli */
  }
  listeners.forEach((l) => l());
  if (on) sfx.click();
}

/** Ses ayarını izleyen hook (ayarlar paneli için). */
export function useSoundEnabled(): [boolean, (on: boolean) => void] {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return [enabled, setSoundEnabled];
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** İlk dokunuşta ses motorunu açar; her düğmeye basışta kısa bir "tık" çalar. */
export function installSoundUnlock() {
  if (typeof document === "undefined") return;
  const unlock = () => {
    audio();
  };
  document.addEventListener("pointerdown", unlock, { capture: true });
  document.addEventListener("keydown", unlock, { capture: true });
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    if (t?.closest?.("button:not([data-silent])")) sfx.click();
  });
}

type Wave = OscillatorType;

/** Tek nota: frekans (Hz), başlangıç (sn, şimdiden), süre (sn). `to` verilirse frekans kayar. */
function tone(freq: number, start: number, dur: number, opts: { wave?: Wave; vol?: number; to?: number } = {}) {
  const a = audio();
  if (!a || !enabled) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = opts.wave ?? "square";
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
  const vol = (opts.vol ?? 0.08) * MASTER;
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Kısa beyaz gürültü (yazar kasa, alkış). */
function noise(start: number, dur: number, vol = 0.05) {
  const a = audio();
  if (!a || !enabled) return;
  const t0 = a.currentTime + start;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  const gain = a.createGain();
  src.buffer = buf;
  gain.gain.setValueAtTime(vol * MASTER, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(gain).connect(a.destination);
  src.start(t0);
}

/** Notalar (Hz). */
const N = { C4: 262, Eb4: 311, Gb4: 370, G4: 392, A4: 440, C5: 523, E5: 659, G5: 784, C6: 1047 };

export const sfx = {
  /** Düğme tıklaması. */
  click() {
    tone(N.C6, 0, 0.04, { vol: 0.04 });
  },
  /** Tur kartı: kısa yükselen arpej. */
  round() {
    [N.C5, N.E5, N.G5].forEach((f, i) => tone(f, i * 0.07, 0.09, { vol: 0.06 }));
  },
  /** Alım satımlar yapıldı: yazar kasa. */
  trade() {
    noise(0, 0.05, 0.05);
    tone(N.C6, 0.04, 0.08, { vol: 0.05 });
    tone(N.G5 * 2, 0.1, 0.12, { vol: 0.05 });
  },
  /** Oynatmada portföy bir gün yükseldi / düştü. */
  dayUp() {
    tone(N.G4, 0, 0.08, { vol: 0.05, to: N.C5 });
  },
  dayDown() {
    tone(N.G4, 0, 0.1, { vol: 0.05, wave: "triangle", to: N.C4 });
  },
  /** Tur sonucu: benchmark'ı yendin / geride kaldın. */
  good() {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, i * 0.06, 0.1, { vol: 0.06 }));
  },
  bad() {
    [N.G4, N.Eb4, N.C4].forEach((f, i) => tone(f, i * 0.11, 0.14, { vol: 0.06, wave: "triangle" }));
  },
  /** SON DAKİKA alarmı. */
  breaking() {
    for (let i = 0; i < 3; i++) {
      tone(N.A4 * 2, i * 0.22, 0.1, { vol: 0.05 });
      tone(N.E5, i * 0.22 + 0.11, 0.1, { vol: 0.05 });
    }
  },
  /** Başkan konuşurken ağız hareketiyle gelen kısa "bla". */
  talk() {
    tone(140 + Math.random() * 60, 0, 0.05, { vol: 0.035, wave: "square" });
  },
  /** Oyun sonu: benchmark'ı yendin. */
  win() {
    const notes = [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6];
    notes.forEach((f, i) => tone(f, i * 0.1, i === notes.length - 1 ? 0.35 : 0.1, { vol: 0.06 }));
    noise(0.55, 0.3, 0.02);
  },
  /** Oyun sonu: benchmark önde. */
  lose() {
    [N.G4, N.Gb4, N.Eb4, N.C4].forEach((f, i) => tone(f, i * 0.18, i === 3 ? 0.4 : 0.16, { vol: 0.06, wave: "triangle" }));
  },
  /** Açılış (yemin töreni) fanfarı: yükselen boru melodisi. */
  anthem() {
    const notes = [N.G4, N.C5, N.E5, N.G5, N.E5, N.G5];
    const at = [0, 0.14, 0.28, 0.42, 0.62, 0.76];
    notes.forEach((f, i) => tone(f, at[i], i === notes.length - 1 ? 0.5 : 0.13, { vol: 0.06 }));
    notes.forEach((f, i) => tone(f / 2, at[i], i === notes.length - 1 ? 0.5 : 0.13, { vol: 0.03, wave: "triangle" }));
  },
  /** Ayarlar paneli açıldı / kapandı. */
  open() {
    tone(N.E5, 0, 0.05, { vol: 0.04 });
    tone(N.A4 * 2, 0.05, 0.06, { vol: 0.04 });
  },
};
