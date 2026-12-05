"""NASA POWER agroclimatology & MERRA-2 soil moisture client with bounded retries."""

from __future__ import annotations

import time
from datetime import date, timedelta
from typing import Any
import requests

from config.settings import settings
from phase1_ingest.biophysical_features import (
    compute_gdd,
    compute_paw_and_cwsi,
    compute_vpd_kpa,
)

NASA_POWER_PARAMS = (
    "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,ALLSKY_SFC_SW_DWN,"
    "RH2M,WS2M,GWETTOP,GWETROOT,EVPTRNS"
)


def _valid_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    return None if f <= -900.0 else round(f, 4)


def fetch_nasa_power_daily(
    lat: float,
    lon: float,
    lookback_days: int = 30,
    start_date: date | None = None,
    end_date: date | None = None,
    timeout: int = 18,
) -> dict[str, Any]:
    """Fetch essential daily NASA POWER climate & soil wetness records with bounded retries."""
    t0 = time.perf_counter()
    end_dt = end_date or (date.today() - timedelta(days=settings.nasa_power_lag_days))
    start_dt = start_date or (end_dt - timedelta(days=lookback_days))

    params = {
        "parameters": NASA_POWER_PARAMS,
        "community": "AG",
        "longitude": round(lon, 4),
        "latitude": round(lat, 4),
        "start": start_dt.strftime("%Y%m%d"),
        "end": end_dt.strftime("%Y%m%d"),
        "format": "JSON",
    }

    last_exc: Exception | None = None
    payload: dict[str, Any] = {}
    for attempt in range(2):
        try:
            resp = requests.get(settings.nasa_power_base_url, params=params, timeout=timeout)
            resp.raise_for_status()
            payload = resp.json()
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(1.0)
    if last_exc is not None:
        raise last_exc

    param_map = payload["properties"]["parameter"]
    records: list[dict[str, Any]] = []
    for yyyymmdd in sorted(param_map.get("T2M", {}).keys()):
        t_max = _valid_float(param_map["T2M_MAX"].get(yyyymmdd))
        t_min = _valid_float(param_map["T2M_MIN"].get(yyyymmdd))
        t_mean = _valid_float(param_map["T2M"].get(yyyymmdd))
        rh = _valid_float(param_map["RH2M"].get(yyyymmdd))
        gwetroot = _valid_float(param_map["GWETROOT"].get(yyyymmdd))

        if t_max is None or t_min is None or t_mean is None or gwetroot is None:
            continue

        vpd = compute_vpd_kpa(t_mean, rh if rh is not None else 60.0)
        gdd = compute_gdd(t_max, t_min, base_c=5.0)
        _, cwsi = compute_paw_and_cwsi(gwetroot)

        records.append(
            {
                "date": f"{yyyymmdd[:4]}-{yyyymmdd[4:6]}-{yyyymmdd[6:8]}",
                "temp_max_C": t_max,
                "temp_min_C": t_min,
                "temp_mean_C": t_mean,
                "rainfall_mm": _valid_float(param_map["PRECTOTCORR"].get(yyyymmdd)) or 0.0,
                "solar_irradiance_MJ": _valid_float(param_map["ALLSKY_SFC_SW_DWN"].get(yyyymmdd)),
                "relative_humidity_pct": rh,
                "wind_speed_ms": _valid_float(param_map["WS2M"].get(yyyymmdd)),
                "surface_soil_moisture_0_5cm": _valid_float(param_map["GWETTOP"].get(yyyymmdd)),
                "rootzone_soil_moisture_0_100cm": gwetroot,
                "evapotranspiration_flux_MJ": _valid_float(param_map["EVPTRNS"].get(yyyymmdd)),
                "vpd_kpa": vpd,
                "gdd_base5": gdd,
                "cwsi": cwsi,
                "heat_stress_ge_35C": t_max >= 35.0,
                "frost_risk_le_4C": t_min <= 4.0,
            }
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    return {
        "source": "NASA POWER (AG / MERRA-2)",
        "status": "ok" if records else "empty",
        "latency_ms": elapsed_ms,
        "window": {"start": start_dt.isoformat(), "end": end_dt.isoformat()},
        "record_count": len(records),
        "latest_record": records[-1] if records else None,
        "records": records,
    }
