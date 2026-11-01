import json
import re

import numpy as np
import pandas as pd
import pytest

from kp_pipeline.calendar import align_prices, align_step, weekday_calendar
from kp_pipeline.config import APP_DATA, RAW_DIR
from kp_pipeline.generate import (
    Panel,
    cash_growth,
    daily_order,
    label_regimes,
    make_candidates,
    max_drawdown,
    window_ok,
)
from kp_pipeline.notes import tr_num, tr_pct
from kp_pipeline.sources.tcmb_policy import parse_policy_table


# --- takvim ---------------------------------------------------------------

def test_weekday_calendar_has_no_weekends():
    cal = weekday_calendar("2024-01-01", "2024-01-31")
    assert all(d.weekday() < 5 for d in cal)
    assert len(cal) == 23


def test_align_prices_fills_holidays_and_marks_them():
    cal = weekday_calendar("2024-01-01", "2024-01-10")
    s = pd.Series([10.0, 11.0, 12.0], index=pd.to_datetime(["2024-01-01", "2024-01-03", "2024-01-08"]))
    aligned, filled = align_prices(s, cal, max_consecutive=7)
    assert aligned.loc["2024-01-02"] == 10.0
    assert aligned.loc["2024-01-05"] == 11.0
    assert filled.loc["2024-01-02"] and not filled.loc["2024-01-03"]
    # son gözlemden sonra doldurma yok
    assert np.isnan(aligned.loc["2024-01-09"]) and np.isnan(aligned.loc["2024-01-10"])


def test_align_prices_respects_gap_limit():
    cal = weekday_calendar("2024-01-01", "2024-01-31")
    s = pd.Series([1.0, 2.0], index=pd.to_datetime(["2024-01-01", "2024-01-31"]))
    aligned, _ = align_prices(s, cal, max_consecutive=3)
    assert aligned.iloc[1:4].tolist() == [1.0, 1.0, 1.0]
    assert np.isnan(aligned.iloc[4])


def test_align_prices_drops_crypto_weekends():
    days = pd.date_range("2024-01-05", "2024-01-08")  # Cum, Cmt, Paz, Pzt
    s = pd.Series([100.0, 50.0, 60.0, 70.0], index=days)
    aligned, filled = align_prices(s, weekday_calendar("2024-01-05", "2024-01-08"), 7)
    assert aligned.tolist() == [100.0, 70.0]
    assert not filled.any()


def test_align_step_carries_weekend_decision():
    cal = weekday_calendar("2024-01-01", "2024-01-10")
    s = pd.Series([0.40, 0.45], index=pd.to_datetime(["2023-12-01", "2024-01-06"]))  # 6 Ocak cumartesi
    r = align_step(s, cal)
    assert r.loc["2024-01-05"] == 0.40
    assert r.loc["2024-01-08"] == 0.45


# --- TCMB tablo ayrıştırma ---------------------------------------------------

def test_parse_policy_table():
    html = """<table><tr><td>Tarih</td><td>Borç Alma</td><td>Borç Verme</td></tr>
    <tr><td>20.05.2010</td><td>-</td><td>7.00</td></tr>
    <tr><td>13.09.2018</td><td>-</td><td>24.00</td></tr></table>"""
    s = parse_policy_table(html)
    assert s.loc["2010-05-20"] == pytest.approx(0.07)
    assert s.loc["2018-09-13"] == pytest.approx(0.24)


# --- üretim yardımcıları ------------------------------------------------------

def make_panel(n_days=400, seed=1):
    rng = np.random.default_rng(seed)
    cal = weekday_calendar("2015-01-01", pd.Timestamp("2015-01-01") + pd.offsets.BDay(n_days - 1))
    assets = {
        "h": {"assetClass": "hisse", "costProfile": "bist_hisse", "currency": "TRY"},
        "u": {"assetClass": "hisse", "costProfile": "abd_hisse_etf", "currency": "USD"},
        "a": {"assetClass": "altin", "costProfile": "altin", "currency": "USD"},
        "t": {"assetClass": "tahvil", "costProfile": "tahvil_etf", "currency": "USD", "usdBond": True},
        "k": {"assetClass": "kripto", "costProfile": "kripto", "currency": "USD"},
        "d1": {"assetClass": "doviz", "costProfile": "doviz", "currency": "TRY", "usdFx": True},
        "d2": {"assetClass": "doviz", "costProfile": "doviz", "currency": "TRY"},
    }
    prices = pd.DataFrame(
        {k: 100 * np.exp(np.cumsum(rng.normal(0, 0.01, len(cal)))) for k in assets}, index=cal
    )
    filled = pd.DataFrame(False, index=cal, columns=prices.columns)
    usdtry = pd.Series(100 * np.exp(np.cumsum(rng.normal(0, 0.005, len(cal)))), index=cal)
    rate = pd.Series(0.365, index=cal)
    return Panel(cal, prices, filled, usdtry, pd.Series(False, index=cal), rate, assets)


CFG = {
    "historyDays": 90, "rounds": 6, "roundDays": 5, "minAssets": 5,
    "types": ["bist_hisse", "abd_hisse_etf", "altin", "tahvil_etf", "kripto", "doviz"], "candidates": 40,
    "calendarFill": {"maxConsecutive": 7, "maxFraction": 0.1}, "avoidUsdFxWithUsdBond": True,
}


def test_cash_growth_counts_weekend_days():
    p = make_panel()
    g = cash_growth(p, t0=0, play_days=10)
    for i, f in enumerate(g, start=1):
        days = (p.cal[i] - p.cal[i - 1]).days
        assert f == pytest.approx((1 + 0.365 / 365) ** days)
    assert max(g) > min(g)  # pazartesi 3 günlük faiz alır


def test_max_drawdown():
    assert max_drawdown(np.array([100, 120, 90, 130, 117])) == pytest.approx(0.25)
    assert max_drawdown(np.array([1, 2, 3])) == 0.0


def test_window_ok_rejects_missing_and_overfilled():
    p = make_panel()
    assert window_ok(p, ["h"], 0, 120, 0.1)
    p.prices.iloc[50, p.prices.columns.get_loc("h")] = np.nan
    assert not window_ok(p, ["h"], 0, 120, 0.1)
    p.filled.iloc[200:220, p.filled.columns.get_loc("a")] = True
    assert not window_ok(p, ["a"], 150, 120, 0.1)


def test_candidates_are_deterministic_and_rule_abiding():
    p = make_panel()
    a = make_candidates(p, CFG, np.random.default_rng(7))
    b = make_candidates(p, CFG, np.random.default_rng(7))
    assert [(c.start, c.asset_ids) for c in a] == [(c.start, c.asset_ids) for c in b]
    for c in a:
        types = [p.assets[x]["costProfile"] for x in c.asset_ids]
        assert len(set(types)) == len(types) == 6
        if "t" in c.asset_ids:
            assert "d1" not in c.asset_ids  # USD tahvil varken USD/TRY seçilmez
    label_regimes(a)
    assert {c.regime for c in a} <= {"kriz", "karisik", "sakin"}


def test_daily_order_is_permutation_and_spreads_famous():
    ids = [f"S-{i:04d}" for i in range(1, 81)]
    famous = {"S-0001", "S-0002", "S-0003", "S-0004"}
    order = daily_order(ids, famous, np.random.default_rng(3))
    assert sorted(order) == ids
    pos = sorted(order.index(f) for f in famous)
    assert min(np.diff(pos)) >= 10


def test_turkish_number_format():
    assert tr_num(1234.5, 2) == "1.234,50"
    assert tr_pct(0.1775) == "%17,75"
    assert tr_pct(0.24) == "%24"


# --- üretilmiş dosya (varsa) -------------------------------------------------

@pytest.mark.skipif(not (APP_DATA / "scenarios.json").exists(), reason="build çalıştırılmamış")
def test_built_file_rules():
    doc = json.loads((APP_DATA / "scenarios.json").read_text(encoding="utf-8"))
    assert len(doc["scenarios"]) >= 60
    for s in doc["scenarios"]:
        types = [a["costProfile"] for a in s["assets"]]
        assert len(set(types)) == len(types) >= 5
        assert all(abs(a["close"][s["historyDays"] - 1] - 100) < 1e-6 for a in s["assets"])
        # oyun gövdesinde tarih veya isim yok
        body = json.dumps({k: v for k, v in s.items() if k != "reveal"})
        assert not re.search(r"\d{4}-\d{2}-\d{2}", body)
        assert "Date" not in body and "name" not in body and "symbol" not in body
    regimes = {s["meta"]["regime"] for s in doc["scenarios"]}
    assert regimes == {"kriz", "karisik", "sakin"}


@pytest.mark.skipif(not (RAW_DIR / "_manifest.json").exists(), reason="ham veri yok")
def test_build_is_deterministic(tmp_path, monkeypatch):
    from kp_pipeline import build as b

    outs = []
    for i in range(2):
        d = tmp_path / str(i)
        monkeypatch.setattr(b, "APP_DATA", d)
        b.build()
        doc = json.loads((d / "scenarios.json").read_text(encoding="utf-8"))
        doc.pop("builtAt")
        outs.append(doc)
    assert outs[0] == outs[1]


def test_ticker_uses_last_two_closes_and_majority_date(monkeypatch):
    from kp_pipeline import ticker

    idx = pd.to_datetime(["2026-10-29", "2026-10-30"])
    weekend = pd.to_datetime(["2026-10-31", "2026-11-01"])

    def fake_raw(sid):
        if sid == "btc":
            return pd.Series([100.0, 110.0], index=weekend)
        return pd.Series([50.0, 51.0], index=idx)

    monkeypatch.setattr(ticker, "load_raw", fake_raw)
    data = ticker.make_ticker()
    assert data["asOf"] == "2026-10-30"
    assert len(data["items"]) == len(ticker.ITEMS)
    bist = data["items"][0]
    assert bist["label"] == "BIST 100" and bist["value"] == 51.0
    assert bist["change"] == pytest.approx(0.02)
    gram = next(i for i in data["items"] if i["label"] == "GRAM ALTIN")
    assert gram["value"] == pytest.approx(51.0 * 51.0 / 31.1034768, rel=1e-6)
