"""Veri kaynağı katmanı.

Her adaptör tek bir şey yapar: bir sembol için günlük kapanış serisi döndürür.
Dönen seri: DatetimeIndex (tz'siz, gün), float değerler, artan sıralı, NaN yok.
Takvim hizalama, temizlik ve kur çevrimi adaptörlerin işi değildir.
"""
from __future__ import annotations

from typing import Protocol

import pandas as pd


class DataSource(Protocol):
    name: str

    def fetch(self, symbol: str, start: str, end: str | None = None) -> pd.Series: ...


def normalize_series(s: pd.Series, name: str) -> pd.Series:
    s = pd.to_numeric(s, errors="coerce").dropna()
    idx = pd.DatetimeIndex(s.index)
    if idx.tz is not None:
        idx = idx.tz_localize(None)
    s.index = idx.normalize()
    s = s[~s.index.duplicated(keep="last")].sort_index()
    s = s[s > 0]
    s.name = name
    return s.astype(float)
