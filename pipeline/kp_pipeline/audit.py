"""Ham serilerdeki en büyük günlük hareketleri listeler; veri hatalarını gözle kontrol için."""
from __future__ import annotations

import numpy as np

from .config import RAW_DIR
from .fetch import load_raw


def audit(top: int = 6) -> None:
    for path in sorted(RAW_DIR.glob("*.csv")):
        sid = path.stem
        s = load_raw(sid)
        r = np.log(s).diff().dropna()
        worst = r.abs().sort_values(ascending=False).head(top)
        items = ", ".join(f"{d.date()} {r[d]:+.3f}" for d in worst.index)
        print(f"{sid:14s} n={len(s):5d}  {items}")
