"""Açıklama ekranındaki dönem notunu üretir.

Not iki kaynaktan oluşur: config/period_events.yaml'daki elle yazılmış olaylar ve
veriden otomatik çıkarılan bilgiler (politika faizi değişimi, dolar/TL değişimi).
Hepsi `noteReviewed: false` ile işaretlenir.
"""
from __future__ import annotations

import pandas as pd

AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def tr_date(d: pd.Timestamp) -> str:
    return f"{d.day} {AYLAR[d.month - 1]} {d.year}"


def tr_num(x: float, digits: int = 2) -> str:
    s = f"{x:,.{digits}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def tr_pct(x: float, digits: int = 2) -> str:
    """Yüzde biçimi; tam sayılarda ondalık yazmaz (ör. %24, %17,75)."""
    v = x * 100
    if abs(v - round(v)) < 1e-9:
        return f"%{int(round(v))}"
    return "%" + tr_num(v, digits)


def events_in(events: list[dict], start: pd.Timestamp, end: pd.Timestamp) -> list[dict]:
    return [e for e in events if start <= pd.Timestamp(e["date"]) <= end]


def make_note(
    window_start: pd.Timestamp,
    play_start: pd.Timestamp,
    window_end: pd.Timestamp,
    rate_start: float,
    rate_end: float,
    usdtry_start: float,
    usdtry_end: float,
    events: list[dict],
) -> str:
    parts = [
        f"Grafikler {tr_date(window_start)} tarihinde başlıyor; oyun {tr_date(play_start)} – {tr_date(window_end)} arasını kapsıyor."
    ]
    for e in events_in(events, window_start, window_end):
        parts.append(f"{tr_date(pd.Timestamp(e['date']))}: {e['text']}")
    if abs(rate_end - rate_start) < 1e-9:
        parts.append(f"TCMB politika faizi oyun boyunca {tr_pct(rate_start)} seviyesinde sabit kaldı.")
    else:
        yon = "yükseldi" if rate_end > rate_start else "indi"
        parts.append(f"TCMB politika faizi oyun boyunca {tr_pct(rate_start)} seviyesinden {tr_pct(rate_end)} seviyesine {yon}.")
    chg = usdtry_end / usdtry_start - 1
    parts.append(
        f"Dolar/TL oyun boyunca {tr_num(usdtry_start, 4)} → {tr_num(usdtry_end, 4)} ({'+' if chg >= 0 else '−'}%{tr_num(abs(chg) * 100, 1)})."
    )
    return "\n".join(parts)
