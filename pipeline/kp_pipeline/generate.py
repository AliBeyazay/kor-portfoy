"""Senaryo adaylarını üretir, rejime göre etiketler ve havuzu seçer.

Tüm rastgelelik tek bir `numpy.random.Generator` üzerinden gelir; aynı ham veri ve
aynı seed ile çıktı birebir aynıdır.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd


@dataclass
class Panel:
    cal: pd.DatetimeIndex
    prices: pd.DataFrame          # sütun: varlık id, yerel para biriminde; NaN = veri yok
    filled: pd.DataFrame          # bool, aynı şekil
    usdtry: pd.Series             # takvime hizalı
    usdtry_filled: pd.Series
    rate: pd.Series               # yıllık politika faizi (ondalık), takvime hizalı
    assets: dict[str, dict]       # id -> universe.yaml kaydı


@dataclass
class Candidate:
    start: int
    asset_ids: list[str]          # slot sırasına göre (A, B, C, ...)
    stress: float = 0.0
    vol: float = 0.0
    mdd: float = 0.0
    regime: str = ""
    famous: list[str] = field(default_factory=list)


def window_ok(panel: Panel, cols: list[str], start: int, n: int, max_fraction: float) -> bool:
    if start < 0 or start + n > len(panel.cal):
        return False
    px = panel.prices[cols].iloc[start:start + n]
    if px.isna().to_numpy().any():
        return False
    if (panel.filled[cols].iloc[start:start + n].mean() > max_fraction).any():
        return False
    return True


def fx_ok(panel: Panel, start: int, n: int, max_fraction: float) -> bool:
    fx = panel.usdtry.iloc[start:start + n]
    return not fx.isna().any() and panel.usdtry_filled.iloc[start:start + n].mean() <= max_fraction


def tl_series(panel: Panel, aid: str, start: int, n: int) -> np.ndarray:
    px = panel.prices[aid].iloc[start:start + n].to_numpy(dtype=float)
    if panel.assets[aid]["currency"] == "USD":
        px = px * panel.usdtry.iloc[start:start + n].to_numpy(dtype=float)
    return px


def cash_growth(panel: Panel, t0: int, play_days: int) -> list[float]:
    """Oyun günü i için (i-1 → i) nakit büyüme çarpanı.

    Politika faizi önceki günün değeri, takvim günü sayısıyla (hafta sonu dahil)
    günlük bileşik: (1 + r/365) ** gün.
    """
    out = []
    for i in range(1, play_days + 1):
        prev, cur = panel.cal[t0 + i - 1], panel.cal[t0 + i]
        r = float(panel.rate.iloc[t0 + i - 1])
        out.append((1.0 + r / 365.0) ** (cur - prev).days)
    return out


def max_drawdown(values: np.ndarray) -> float:
    peak = np.maximum.accumulate(values)
    return float(np.max(1.0 - values / peak))


def benchmark_path(panel: Panel, ids: list[str], t0: int, play_days: int) -> np.ndarray:
    """Eşit ağırlıklı, rebalance edilmeyen portföyün TL değeri (t0 = 1)."""
    paths = [tl_series(panel, a, t0, play_days + 1) for a in ids]
    return np.mean([p / p[0] for p in paths], axis=0)


def make_candidates(panel: Panel, cfg: dict, rng: np.random.Generator) -> list[Candidate]:
    hist, play = cfg["historyDays"], cfg["rounds"] * cfg["roundDays"]
    n = hist + play
    max_frac = cfg["calendarFill"]["maxFraction"]
    first_rate = panel.rate.first_valid_index()
    # t0 (son geçmiş günü) faiz serisinin başladığı günden sonra olmalı
    min_start = max(0, int(panel.cal.searchsorted(first_rate)) - (hist - 1))
    max_start = len(panel.cal) - n

    by_type: dict[str, list[str]] = {}
    for aid, a in panel.assets.items():
        by_type.setdefault(a["costProfile"], []).append(aid)

    seen: set[tuple[int, tuple[str, ...]]] = set()
    out: list[Candidate] = []
    attempts = 0
    while len(out) < cfg["candidates"] and attempts < cfg["candidates"] * 50:
        attempts += 1
        start = int(rng.integers(min_start, max_start + 1))
        has_usd_bond = False
        ids: list[str] = []
        for t in sorted(cfg["types"], key=lambda c: c != "tahvil_etf"):  # tahvil önce: FX kuralı için
            pool = [a for a in by_type.get(t, []) if window_ok(panel, [a], start, n, max_frac)]
            if t == "doviz" and has_usd_bond and cfg.get("avoidUsdFxWithUsdBond"):
                pool = [a for a in pool if not panel.assets[a].get("usdFx")] or pool
            if not pool:
                continue
            pick = str(rng.choice(pool))
            has_usd_bond = has_usd_bond or bool(panel.assets[pick].get("usdBond"))
            ids.append(pick)
        if len(ids) < cfg["minAssets"]:
            continue
        if any(panel.assets[a]["currency"] == "USD" for a in ids) and not fx_ok(panel, start, n, max_frac):
            continue
        rng.shuffle(ids)  # slot sırası sınıfı ele vermesin
        key = (start, tuple(sorted(ids)))
        if key in seen:
            continue
        seen.add(key)

        t0 = start + hist - 1
        path = benchmark_path(panel, ids, t0, play)
        lr = np.diff(np.log(path))
        out.append(Candidate(start=start, asset_ids=ids, vol=float(np.std(lr) * np.sqrt(252)), mdd=max_drawdown(path)))
    return out


def label_regimes(cands: list[Candidate]) -> None:
    vol_rank = pd.Series([c.vol for c in cands]).rank(pct=True)
    mdd_rank = pd.Series([c.mdd for c in cands]).rank(pct=True)
    stress = (vol_rank + mdd_rank) / 2
    lo, hi = stress.quantile(1 / 3), stress.quantile(2 / 3)
    for c, s in zip(cands, stress):
        c.stress = float(s)
        c.regime = "kriz" if s >= hi else ("sakin" if s <= lo else "karisik")


def mark_famous(cands: list[Candidate], panel: Panel, cfg: dict, periods: list[dict]) -> None:
    hist, play = cfg["historyDays"], cfg["rounds"] * cfg["roundDays"]
    for c in cands:
        play_dates = panel.cal[c.start + hist: c.start + hist + play]
        for p in periods:
            overlap = ((play_dates >= pd.Timestamp(p["start"])) & (play_dates <= pd.Timestamp(p["end"]))).sum()
            if overlap >= cfg["famousOverlapDays"]:
                c.famous.append(p["label"])


def select_pool(cands: list[Candidate], cfg: dict, rng: np.random.Generator) -> list[Candidate]:
    quota = dict(cfg["regimeQuota"])
    order = rng.permutation(len(cands))
    chosen: list[Candidate] = []
    famous_count = 0
    for i in order:
        c = cands[i]
        if quota.get(c.regime, 0) <= 0:
            continue
        if any(abs(c.start - o.start) < cfg["minStartGap"] for o in chosen):
            continue
        if c.famous and famous_count >= cfg["maxFamous"]:
            continue
        chosen.append(c)
        quota[c.regime] -= 1
        famous_count += bool(c.famous)
        if sum(quota.values()) == 0:
            break
    if len(chosen) < cfg["poolSize"]:
        missing = {k: v for k, v in quota.items() if v > 0}
        raise RuntimeError(f"Havuz doldurulamadı: {len(chosen)}/{cfg['poolSize']}, eksik kota {missing}")
    return sorted(chosen, key=lambda c: c.start)


def daily_order(ids: list[str], famous: set[str], rng: np.random.Generator) -> list[str]:
    """Günlük oynatma sırası: normal senaryolar karışık, tanınır olanlar eşit aralıklı serpiştirilir."""
    normal = [i for i in ids if i not in famous]
    fam = [i for i in ids if i in famous]
    normal = [normal[k] for k in rng.permutation(len(normal))]
    fam = [fam[k] for k in rng.permutation(len(fam))]
    if not fam:
        return normal
    out = list(normal)
    step = len(ids) / len(fam)
    for j, f in enumerate(fam):
        out.insert(min(len(out), int(round(step * j + step / 2))), f)
    return out
