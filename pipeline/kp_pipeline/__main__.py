"""Kullanım:
    python -m kp_pipeline fetch [id ...]   # ham veriyi çek (ağ gerekir)
    python -m kp_pipeline audit            # ham serilerde şüpheli sıçramaları listele
    python -m kp_pipeline build            # senaryo havuzunu üret (çevrimdışı, deterministik)
    python -m kp_pipeline ticker           # menü şeridi için son kapanışlar (app/public/ticker.json)
"""
from __future__ import annotations

import sys


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 1
    cmd, rest = argv[0], argv[1:]
    if cmd == "fetch":
        from .fetch import fetch_all

        fetch_all(set(rest) or None)
    elif cmd == "audit":
        from .audit import audit

        audit()
    elif cmd == "build":
        from .build import build

        build()
    elif cmd == "ticker":
        from .ticker import write_ticker

        write_ticker()
    else:
        print(__doc__)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
