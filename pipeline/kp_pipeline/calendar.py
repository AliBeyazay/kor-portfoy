"""Ortak takvim: hafta içi günler (Pzt–Cum), tatil takvimi yok.

Her seri bu takvime hizalanır. Eksik günler (resmî tatiller, bayramlar, borsa
kapanışları) son kapanışla doldurulur ve `filled` olarak işaretlenir. Kripto gibi
7/24 serilerde hafta sonu değerleri düşer; cumartesi-pazar hareketi pazartesiye katlanır.
"""
from __future__ import annotations

import pandas as pd


def weekday_calendar(start: str | pd.Timestamp, end: str | pd.Timestamp) -> pd.DatetimeIndex:
    return pd.bdate_range(start, end)


def align_prices(s: pd.Series, cal: pd.DatetimeIndex, max_consecutive: int) -> tuple[pd.Series, pd.Series]:
    """Fiyat serisini takvime hizalar.

    Dönen değerler: (hizalanmış seri, doldurma maskesi). İlk gözlemden önceki,
    son gözlemden sonraki ve `max_consecutive`'den uzun boşluklardaki günler NaN kalır.
    """
    s = s.reindex(cal)
    observed = s.notna()
    last_obs = observed[observed].index.max() if observed.any() else None
    aligned = s.ffill(limit=max_consecutive)
    if last_obs is not None:
        aligned[aligned.index > last_obs] = float("nan")
    filled = aligned.notna() & ~observed
    return aligned, filled


def align_step(s: pd.Series, cal: pd.DatetimeIndex) -> pd.Series:
    """Karar tarihli adım serisini (ör. politika faizi) her takvim gününe yayar.

    Karar hafta sonuna düşse bile ertesi iş gününden itibaren geçerli olur.
    İlk karardan önceki günler NaN kalır.
    """
    union = s.index.union(cal)
    return s.reindex(union).ffill().reindex(cal)
