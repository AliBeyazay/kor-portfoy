"""TCMB EVDS adaptörü.

DURUM: TEST EDİLMEDİ. API anahtarı olmadan denenemedi; uç nokta biçimi evds2
dokümantasyonuna göre yazıldı (anahtar HTTP başlığında). EVDS 3 geçişinde
değişmiş olabilir. İlk kullanımda birkaç değeri TCMB'nin yayımladığı rakamlarla
karşılaştır.

Kullanım koşulları (Ekim 2026 metni okundu): kaynak gösterilerek kullanılabilir ve
yayımlanabilir; ürüne konulursa kullanıcıya ek ücret olarak yansıtılamaz.
"""
from __future__ import annotations

import os

import pandas as pd
import requests

from .base import normalize_series

BASE = "https://evds2.tcmb.gov.tr/service/evds/"


class EvdsSource:
    name = "evds"

    def __init__(self, api_key_env: str = "EVDS_API_KEY"):
        self.api_key_env = api_key_env

    def fetch(self, symbol: str, start: str, end: str | None = None) -> pd.Series:
        key = os.environ.get(self.api_key_env)
        if not key:
            raise RuntimeError(f"EVDS için {self.api_key_env} ortam değişkeni tanımlı değil")
        s = pd.Timestamp(start).strftime("%d-%m-%Y")
        e = pd.Timestamp(end or pd.Timestamp.today()).strftime("%d-%m-%Y")
        url = f"{BASE}series={symbol}&startDate={s}&endDate={e}&type=json"
        r = requests.get(url, headers={"key": key}, timeout=60)
        r.raise_for_status()
        items = r.json()["items"]
        col = symbol.replace(".", "_")
        dates = pd.to_datetime([it["Tarih"] for it in items], format="%d-%m-%Y")
        vals = [it.get(col) for it in items]
        return normalize_series(pd.Series(vals, index=dates), symbol)
