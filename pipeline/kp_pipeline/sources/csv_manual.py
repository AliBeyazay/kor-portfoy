"""Elle indirilmiş veya lisanslı sağlayıcıdan gelen CSV'ler için genel adaptör.

Beklenen biçim: `date,close` başlıklı, tarih ISO (YYYY-MM-DD). Sembol, pipeline/manual/
altındaki dosya adıdır (ör. symbol: bist_kyd_dibs_tum -> manual/bist_kyd_dibs_tum.csv).
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from .base import normalize_series

MANUAL_DIR = Path(__file__).resolve().parents[2] / "manual"


class CsvManualSource:
    name = "csv"

    def fetch(self, symbol: str, start: str, end: str | None = None) -> pd.Series:
        df = pd.read_csv(MANUAL_DIR / f"{symbol}.csv", parse_dates=["date"])
        s = normalize_series(df.set_index("date")["close"], symbol)
        s = s[s.index >= pd.Timestamp(start)]
        return s[s.index <= pd.Timestamp(end)] if end else s
