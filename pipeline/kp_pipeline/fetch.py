"""Ham verileri kaynaklardan çekip raw/ altına CSV olarak önbellekler.

Oyun çalışırken dış API'ye bağlanılmaz; bu adım yalnızca geliştirici makinesinde çalışır.
"""
from __future__ import annotations

import json
from datetime import date

import pandas as pd

from .config import RAW_DIR, load_yaml
from .sources import get_source

START = "2009-01-01"


def _use_system_certs() -> None:
    # Windows sertifika deposunu kullan (kurumsal proxy / yerel CA olan ortamlar için).
    try:
        import truststore

        truststore.inject_into_ssl()
    except ImportError:
        pass


def fetch_all(only: set[str] | None = None) -> None:
    _use_system_certs()
    universe = load_yaml("universe.yaml")
    RAW_DIR.mkdir(exist_ok=True)
    jobs: list[tuple[str, dict]] = [(a["id"], a) for a in universe["assets"] if "derived" not in a]
    jobs += [(f"_{k}", v) for k, v in universe["market"].items()]

    manifest_path = RAW_DIR / "_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    for sid, spec in jobs:
        if only and sid not in only:
            continue
        src = get_source(spec["source"], universe)
        s = src.fetch(spec["symbol"], START)
        s.rename("close").to_frame().rename_axis("date").to_csv(RAW_DIR / f"{sid}.csv", float_format="%.6f")
        manifest[sid] = {
            "source": spec["source"],
            "symbol": spec["symbol"],
            "fetched": date.today().isoformat(),
            "first": s.index.min().date().isoformat(),
            "last": s.index.max().date().isoformat(),
            "rows": int(len(s)),
        }
        print(f"{sid:14s} {spec['source']:12s} {spec['symbol']:12s} {len(s):6d} satır  {manifest[sid]['first']} → {manifest[sid]['last']}")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")


def load_raw(sid: str) -> pd.Series:
    df = pd.read_csv(RAW_DIR / f"{sid}.csv", parse_dates=["date"]).set_index("date")
    return df["close"].astype(float)
