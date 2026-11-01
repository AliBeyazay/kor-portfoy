"""Ana menüdeki kayan şerit için son kapanış fiyatları.

`python -m kp_pipeline fetch xu100 spy xau _usdtry eurtry brent btc tlt dba` ile ham veri
güncellendikten sonra `python -m kp_pipeline ticker` çalıştırılır; sonuç
app/public/ticker.json'a yazılır. GitHub Actions her iş günü akşamı ikisini de çalıştırır
(.github/workflows/ticker.yml). Fiyatlar anlık değil, son kapanıştır.
"""
from __future__ import annotations

import json

import pandas as pd

from .build import TROY_OUNCE_GRAMS
from .config import ROOT
from .fetch import load_raw

TICKER_JSON = ROOT.parent / "app" / "public" / "ticker.json"

# Şeritteki sıra: (ham seri, etiket, birim, ondalık). Etiketler şeritte olduğu gibi (büyük harf) gösterilir.
ITEMS = [
    ("xu100", "BIST 100", "", 0),
    ("spy", "S&P 500 (SPY)", "$", 2),
    ("gram_altin", "GRAM ALTIN", "₺", 0),
    ("_usdtry", "DOLAR", "₺", 2),
    ("eurtry", "EURO", "₺", 2),
    ("brent", "BRENT PETROL", "$", 2),
    ("btc", "BITCOIN", "$", 0),
    ("tlt", "ABD TAHVİL (TLT)", "$", 2),
    ("dba", "EMTİA (DBA)", "$", 2),
]

# Ticker için gereken ham seriler (fetch komutuna verilir)
FETCH_IDS = ["xu100", "spy", "xau", "_usdtry", "eurtry", "brent", "btc", "tlt", "dba"]


def _series(sid: str) -> pd.Series:
    if sid == "gram_altin":
        xau, usd = load_raw("xau"), load_raw("_usdtry")
        both = pd.concat([xau, usd], axis=1, join="inner").dropna()
        return both.iloc[:, 0] * both.iloc[:, 1] / TROY_OUNCE_GRAMS
    return load_raw(sid).dropna()


def make_ticker() -> dict:
    items = []
    for sid, label, unit, decimals in ITEMS:
        s = _series(sid)
        if len(s) < 2:
            continue
        last, prev = float(s.iloc[-1]), float(s.iloc[-2])
        items.append(
            {
                "label": label,
                "value": round(last, 6),
                "change": round(last / prev - 1, 6),
                "unit": unit,
                "decimals": decimals,
                "date": s.index[-1].date().isoformat(),
            }
        )
    dates = [i["date"] for i in items]
    # Üretim zamanı yazılmaz: fiyatlar değişmediyse dosya da değişmez (gereksiz commit/yayın olmaz)
    return {
        # Çoğu piyasanın son kapanış günü (kripto hafta sonu da işlem görür, onu esas almayız)
        "asOf": max(set(dates), key=lambda d: (dates.count(d), d)),
        "items": items,
    }


def write_ticker() -> None:
    data = make_ticker()
    TICKER_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Ticker: {len(data['items'])} kalem, son kapanış {data['asOf']} → {TICKER_JSON}")
