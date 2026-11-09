/**
 * Ana menüdeki kayan fiyat şeridi. Fiyatlar anlık değil, son kapanıştır: ticker.json her iş günü
 * akşamı GitHub Actions ile güncellenip yayınlanır (pipeline/kp_pipeline/ticker.py).
 * Dosyaya ulaşılamazsa şerit fiyatsız bir başlık gösterir.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { trNumber, trPct } from "../engine";
import { t, tc, upper } from "../i18n";
import { monthName } from "./content";

interface TickerItem {
  label: string;
  value: number;
  change: number;
  unit: string;
  decimals: number;
  date: string;
}
interface TickerData {
  asOf: string;
  items: TickerItem[];
}

function price(i: TickerItem) {
  const v = trNumber(i.value, i.decimals);
  return i.unit === "$" ? `$${v}` : i.unit ? `${v} ${i.unit}` : v;
}

/** Şerit hızı (piksel/saniye); süre yazının gerçek genişliğinden hesaplanır. */
const SPEED = 70;

export function PriceTicker() {
  const [data, setData] = useState<TickerData | null>(null);
  const strip = useRef<HTMLSpanElement>(null);
  // Uzun fiyat listesi de sabit hızla aksın; baştaki boş kısım (yazı sağdan girerken) atlanır
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el || !data) return;
    const total = el.scrollWidth / SPEED;
    const lead = (el.parentElement?.clientWidth ?? 0) / SPEED;
    el.style.animationDuration = `${total}s`;
    el.style.animationDelay = `-${lead}s`;
  }, [data]);
  useEffect(() => {
    let alive = true;
    fetch(`${import.meta.env.BASE_URL}ticker.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TickerData | null) => alive && d?.items?.length && setData(d))
      .catch(() => {
        /* çevrimdışı: fiyatsız başlık */
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!data) {
    return (
      <div className="ticker scene-content" aria-hidden>
        <span>{t("BAŞKAN DEDİ Kİ · PİYASA OYUNU · TARİHLER GİZLİ · FİYATLAR 100'E NORMALİZE · KOMİSYON VAR · NAKİT FAİZ KAZANIR ·")}</span>
      </div>
    );
  }
  const [y, m, d] = data.asOf.split("-").map(Number);
  return (
    <div className="ticker scene-content" aria-label={t("Piyasalar, {date} kapanışı", { date: `${d} ${monthName(m)} ${y}` })}>
      <span ref={strip}>
        <b className="muted">
          {t("SON KAPANIŞ {date}", { date: upper(t("{d} {month}", { d, month: monthName(m) })) })} ·{" "}
        </b>
        {data.items.map((i) => (
          <span key={i.label} className="tick">
            {tc(i.label)} {price(i)}{" "}
            <b className={i.change > 0 ? "up" : i.change < 0 ? "down" : "muted"}>
              {i.change > 0 ? "▲" : i.change < 0 ? "▼" : "■"}
              {trPct(Math.abs(i.change), 1)}
            </b>{" "}
            ·{" "}
          </span>
        ))}
      </span>
    </div>
  );
}
