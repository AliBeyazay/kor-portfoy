"""Ham veriden senaryo havuzunu üretir ve app/src/data/scenarios.json'a yazar.

Ağ kullanmaz; yalnızca raw/ altındaki önbelleği okur.
"""
from __future__ import annotations

import json
from collections import Counter
from datetime import date

import numpy as np
import pandas as pd

from .calendar import align_prices, align_step, weekday_calendar
from .config import APP_DATA, RAW_DIR, load_yaml
from .fetch import load_raw
from .generate import Candidate, Panel, cash_growth, daily_order, label_regimes, make_candidates, mark_famous, select_pool
from .notes import make_note

TROY_OUNCE_GRAMS = 31.1034768
SLOTS = "ABCDEFGH"
SCHEMA_VERSION = 1


def load_panel(universe: dict, cfg: dict) -> Panel:
    raw = {a["id"]: load_raw(a["id"]) for a in universe["assets"] if "derived" not in a}
    usd_raw = load_raw("_usdtry")
    rate_raw = load_raw("_policy_rate")
    end = max(s.index.max() for s in raw.values())
    cal = weekday_calendar(cfg["calendarStart"], end)
    limit = cfg["calendarFill"]["maxConsecutive"]

    prices, filled = {}, {}
    for aid, s in raw.items():
        prices[aid], filled[aid] = align_prices(s, cal, limit)
    usdtry, usdtry_filled = align_prices(usd_raw, cal, limit)

    for a in universe["assets"]:
        if a.get("derived") == "gram_altin":
            prices[a["id"]] = prices["xau"] * usdtry / TROY_OUNCE_GRAMS
            filled[a["id"]] = filled["xau"] | usdtry_filled

    return Panel(
        cal=cal,
        prices=pd.DataFrame(prices),
        filled=pd.DataFrame(filled).fillna(False).astype(bool),
        usdtry=usdtry,
        usdtry_filled=usdtry_filled,
        rate=align_step(rate_raw, cal),
        assets={a["id"]: a for a in universe["assets"]},
    )


def source_label(a: dict, universe: dict) -> str:
    if a.get("derived") == "gram_altin":
        fx = universe["market"]["usdtry"]
        return f"Türetilmiş: ons altın (Yahoo GC=F) × USD/TRY ({fx['source']} {fx['symbol']}) / 31,1035"
    names = {"yahoo": "Yahoo Finance", "evds": "TCMB EVDS", "csv": "Elle yüklenen CSV", "tcmb_policy": "TCMB"}
    return f"{names.get(a['source'], a['source'])} ({a['symbol']})"


def to_scenario(idx: int, c: Candidate, panel: Panel, cfg: dict, universe: dict, events: list[dict]) -> dict:
    hist, play = cfg["historyDays"], cfg["rounds"] * cfg["roundDays"]
    n = hist + play
    t0 = c.start + hist - 1
    sl = slice(c.start, c.start + n)
    assets, reveal_assets = [], []
    for slot, aid in zip(SLOTS, c.asset_ids):
        a = panel.assets[aid]
        px = panel.prices[aid].iloc[sl].to_numpy(dtype=float)
        norm = px / px[hist - 1] * 100.0
        fill_idx = np.flatnonzero(panel.filled[aid].iloc[sl].to_numpy()).tolist()
        type_info = universe["typeLabels"][a["costProfile"]]
        assets.append({
            "slot": slot,
            "assetClass": a["assetClass"],
            "label": type_info["label"],
            "hint": type_info["hint"],
            "costProfile": a["costProfile"],
            "currency": a["currency"],
            "close": [round(float(v), 3) for v in norm],
            "filled": fill_idx,
        })
        reveal_assets.append({
            "slot": slot,
            "assetClass": a["assetClass"],
            "name": a["name"],
            "symbol": a.get("symbol", a["id"]),
            "source": source_label(a, universe),
        })
    fx = panel.usdtry.iloc[sl].to_numpy(dtype=float)
    dates = panel.cal[sl]
    end_i = c.start + n - 1
    rate_start, rate_end = float(panel.rate.iloc[t0]), float(panel.rate.iloc[end_i - 1])
    flags = []
    if any(a["filled"] for a in assets):
        flags.append("holiday_fill")
    return {
        "id": f"S-{idx + 1:04d}",
        "historyDays": hist,
        "rounds": cfg["rounds"],
        "roundDays": cfg["roundDays"],
        "assets": assets,
        "fx": {"USDTRY": [round(float(v), 3) for v in fx / fx[hist - 1] * 100.0]},
        "cashGrowth": [round(g, 8) for g in cash_growth(panel, t0, play)],
        "meta": {
            "regime": c.regime,
            "stress": round(c.stress, 3),
            "easyToRecognize": bool(c.famous),
            "famousPeriods": c.famous,
            "flags": flags,
        },
        "reveal": {
            "startDate": dates[0].date().isoformat(),
            "playStartDate": dates[hist].date().isoformat(),
            "endDate": dates[-1].date().isoformat(),
            "assets": reveal_assets,
            "fxLevels": {"start": round(float(fx[hist - 1]), 4), "end": round(float(fx[-1]), 4)},
            "cashRateAnnual": {"start": rate_start, "end": rate_end},
            "note": make_note(dates[0], dates[hist], dates[-1], rate_start, rate_end, float(fx[hist - 1]), float(fx[-1]), events),
            "noteReviewed": False,
        },
    }


def validate(doc: dict) -> None:
    ids = set()
    for s in doc["scenarios"]:
        n = s["historyDays"] + s["rounds"] * s["roundDays"]
        assert s["id"] not in ids, s["id"]
        ids.add(s["id"])
        assert 6 <= len(s["assets"]) <= len(SLOTS)
        types = [a["costProfile"] for a in s["assets"]]
        assert len(set(types)) == len(types), f"{s['id']}: aynı türden iki varlık"
        for a in s["assets"]:
            assert len(a["close"]) == n
            assert abs(a["close"][s["historyDays"] - 1] - 100.0) < 1e-6
            assert all(v > 0 and np.isfinite(v) for v in a["close"])
        assert len(s["fx"]["USDTRY"]) == n
        assert len(s["cashGrowth"]) == s["rounds"] * s["roundDays"]
        assert all(1.0 <= g < 1.01 for g in s["cashGrowth"])
    assert sorted(doc["order"]) == sorted(ids)


def build() -> None:
    universe = load_yaml("universe.yaml")
    cfg = load_yaml("scenarios.yaml")
    periods = load_yaml("famous_periods.yaml")
    events = load_yaml("period_events.yaml")
    assert sum(cfg["regimeQuota"].values()) == cfg["poolSize"]

    panel = load_panel(universe, cfg)
    rng = np.random.default_rng(cfg["seed"])
    cands = make_candidates(panel, cfg, rng)
    label_regimes(cands)
    mark_famous(cands, panel, cfg, periods)
    pool = select_pool(cands, cfg, rng)

    scenarios = [to_scenario(i, c, panel, cfg, universe, events) for i, c in enumerate(pool)]
    famous_ids = {s["id"] for s in scenarios if s["meta"]["easyToRecognize"]}
    manifest = json.loads((RAW_DIR / "_manifest.json").read_text(encoding="utf-8"))
    doc = {
        "schemaVersion": SCHEMA_VERSION,
        "dataVersion": max(m["fetched"] for m in manifest.values()),
        "builtAt": date.today().isoformat(),
        "order": daily_order([s["id"] for s in scenarios], famous_ids, rng),
        "scenarios": scenarios,
    }
    validate(doc)
    APP_DATA.mkdir(parents=True, exist_ok=True)
    out = APP_DATA / "scenarios.json"
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"Aday: {len(cands)}  Havuz: {len(scenarios)}  Dosya: {out} ({out.stat().st_size / 1024:.0f} KB)")
    print("Rejim:", dict(Counter(s["meta"]["regime"] for s in scenarios)))
    print("Kolay tanınır:", len(famous_ids))
    print("Varlık sayısı:", dict(Counter(len(s["assets"]) for s in scenarios)))
    print("Varlık kullanımı:", dict(Counter(a["symbol"] for s in scenarios for a in s["reveal"]["assets"])))
    years = Counter(s["reveal"]["playStartDate"][:4] for s in scenarios)
    print("Yıl dağılımı:", dict(sorted(years.items())))
