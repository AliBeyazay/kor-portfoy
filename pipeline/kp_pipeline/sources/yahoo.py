"""Yahoo Finance (yfinance) adaptörü.

Kullanım koşulları: Yahoo yalnızca kişisel, devredilemez kullanım lisansı veriyor;
yfinance resmi olmayan bir araç. SADECE kişisel prototip içindir, yayınlanan üründe
kullanılmamalı. Bkz. docs/DATA_SOURCES.md.
"""
from __future__ import annotations

import pandas as pd

from .base import normalize_series


class YahooSource:
    name = "yahoo"

    def fetch(self, symbol: str, start: str, end: str | None = None) -> pd.Series:
        import yfinance as yf

        # auto_adjust=True: bölünme ve temettüye göre düzeltilmiş kapanış (toplam getiri)
        df = yf.download(symbol, start=start, end=end, progress=False, auto_adjust=True, threads=False)
        if df is None or df.empty:
            raise RuntimeError(f"Yahoo boş veri döndürdü: {symbol}")
        close = df["Close"]
        if isinstance(close, pd.DataFrame):
            close = close.iloc[:, 0]
        return normalize_series(close, symbol)
