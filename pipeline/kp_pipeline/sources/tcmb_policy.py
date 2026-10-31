"""TCMB politika faizi (bir hafta vadeli repo, borç verme) adaptörü.

Kaynak: TCMB web sitesindeki "1 Hafta Repo" karar tablosu. Tablo yalnızca karar
tarihlerini içerir (20.05.2010'dan itibaren); seri adım fonksiyonudur, günlüğe
çevirme takvim katmanında forward-fill ile yapılır.

Kullanım koşulları: TCMB internet sitesi verisi, kaynak gösterilerek kullanılabilir
(EVDS Kullanım Şartları ile aynı çerçeve). Bkz. docs/DATA_SOURCES.md.
"""
from __future__ import annotations

import io

import pandas as pd
import requests

from .base import normalize_series

URL = (
    "https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Temel+Faaliyetler/"
    "Para+Politikasi/Merkez+Bankasi+Faiz+Oranlari/1+Hafta+Repo"
)


def parse_policy_table(html: str) -> pd.Series:
    tables = pd.read_html(io.StringIO(html), thousands=None, decimal=".")
    for t in tables:
        if t.shape[1] < 3:
            continue
        header = [str(x) for x in t.iloc[0].tolist()]
        if "Tarih" not in header[0]:
            continue
        body = t.iloc[1:]
        dates = pd.to_datetime(body.iloc[:, 0], format="%d.%m.%Y")
        rates = pd.to_numeric(body.iloc[:, 2].astype(str).str.replace(",", "."), errors="coerce")
        return normalize_series(pd.Series(rates.values / 100.0, index=dates), "policy_rate")
    raise RuntimeError("TCMB 1 hafta repo tablosu sayfada bulunamadı")


class TcmbPolicySource:
    name = "tcmb_policy"

    def fetch(self, symbol: str, start: str, end: str | None = None) -> pd.Series:
        html = requests.get(URL, timeout=60, headers={"User-Agent": "Mozilla/5.0"}).text
        s = parse_policy_table(html)
        return s[s.index <= pd.Timestamp(end)] if end else s
