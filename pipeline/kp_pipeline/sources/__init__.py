from __future__ import annotations

from .base import DataSource
from .csv_manual import CsvManualSource
from .evds import EvdsSource
from .tcmb_policy import TcmbPolicySource
from .yahoo import YahooSource


def get_source(name: str, config: dict | None = None) -> DataSource:
    config = config or {}
    if name == "yahoo":
        return YahooSource()
    if name == "tcmb_policy":
        return TcmbPolicySource()
    if name == "evds":
        return EvdsSource(config.get("evds", {}).get("api_key_env", "EVDS_API_KEY"))
    if name == "csv":
        return CsvManualSource()
    raise ValueError(f"Bilinmeyen kaynak: {name}")
