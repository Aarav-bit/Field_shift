"""Bulk Zone 1 Database Pre-Seeder across all 11 cities & 245 agricultural areas (real data only)."""

from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from phase1_ingest.agent1_fetcher import load_farmers_registry
from phase1_ingest.live_weather_bridge import fetch_live_weather_bridge
from phase1_ingest.nasa_power_client import fetch_nasa_power_daily
from phase2_backend.database import get_db_session, init_db
from phase2_backend.models import DailyTelemetry, FarmParcel
from phase2_backend.orchestrator import seed_all_zone1_parcels


def seed_zone1_real_climate_and_purge_fakes(lookback_days: int = 25) -> dict[str, Any]:
    """Purge synthetic soil baselines and populate real NASA + Open-Meteo telemetry across Zone 1."""
    t0 = time.perf_counter()
    init_db()
    seed_all_zone1_parcels()
    zones = load_farmers_registry()

    grid_buckets: dict[tuple[float, float], list[dict[str, Any]]] = {}
    for z in zones:
        key = (
            round(float(z["centroid"]["lat"]) * 4.0) / 4.0,
            round(float(z["centroid"]["lon"]) * 4.0) / 4.0,
        )
        grid_buckets.setdefault(key, []).append(z)

    def _fetch_cell(cell_key: tuple[float, float]) -> tuple[tuple[float, float], dict[str, Any], dict[str, Any]]:
        c_lat, c_lon = cell_key
        nasa = fetch_nasa_power_daily(c_lat, c_lon, lookback_days=lookback_days)
        live = fetch_live_weather_bridge(c_lat, c_lon, past_days=3, forecast_days=14)
        return cell_key, nasa, live

    cell_data: dict[tuple[float, float], tuple[dict[str, Any], dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(_fetch_cell, k) for k in grid_buckets]
        for f in as_completed(futures):
            k, nasa, live = f.result()
            cell_data[k] = (nasa, live)

    upserted = 0
    purged_fake_soil = 0
    with get_db_session() as db:
        # Remove any fake hardcoded "Regional Alluvial Baseline" rows so real SoilGrids runs cleanly
        for p in db.query(FarmParcel).all():
            if p.soilgrids_json and "ISRIC SoilGrids" not in p.soilgrids_json:
                p.soilgrids_json = None
                purged_fake_soil += 1

        existing_map = {
            (row.farmer_id, row.date): row
            for row in db.query(DailyTelemetry).all()
        }

        for cell_key, area_list in grid_buckets.items():
            nasa, live = cell_data[cell_key]
            merged: dict[str, tuple[str, dict[str, Any]]] = {}
            for rec in live.get("records", []):
                merged[rec["date"]] = ("live_forecast", rec)
            for rec in nasa.get("records", []):
                merged[rec["date"]] = ("nasa_nrt", rec)

            for z in area_list:
                fid = z["farmer_id"]
                for dt_str, (src_tag, rec) in merged.items():
                    row = existing_map.get((fid, dt_str))
                    if row is None:
                        row = DailyTelemetry(farmer_id=fid, date=dt_str)
                        db.add(row)
                        existing_map[(fid, dt_str)] = row
                    elif row.source == "nasa_nrt" and src_tag == "live_forecast":
                        continue
                    row.source = src_tag
                    row.temp_max_c = float(rec["temp_max_C"])
                    row.temp_min_c = float(rec["temp_min_C"])
                    row.temp_mean_c = float(rec["temp_mean_C"])
                    row.rainfall_mm = float(rec.get("rainfall_mm") or 0.0)
                    row.relative_humidity_pct = rec.get("relative_humidity_pct")
                    row.solar_irradiance_mj = rec.get("solar_irradiance_MJ")
                    row.wind_speed_ms = rec.get("wind_speed_ms")
                    row.wind_gusts_kmh = rec.get("wind_gusts_kmh")
                    row.weather_code = rec.get("weather_code")
                    row.et0_fao_mm = rec.get("et0_fao_mm")
                    row.surface_wetness = rec.get("surface_soil_moisture_0_5cm")
                    row.rootzone_wetness = rec.get("rootzone_soil_moisture_0_100cm")
                    row.et_flux = rec.get("evapotranspiration_flux_MJ")
                    row.vpd_kpa = float(rec["vpd_kpa"])
                    row.gdd_base5 = float(rec["gdd_base5"])
                    row.cwsi = rec.get("cwsi")
                    row.heat_stress_flag = bool(rec.get("heat_stress_ge_35C", False))
                    row.frost_risk_flag = bool(rec.get("frost_risk_le_4C", False))
                    upserted += 1

        db.commit()
        total_rows = db.query(DailyTelemetry).count()

    return {
        "areas_seeded": len(zones),
        "unique_climate_cells": len(grid_buckets),
        "purged_fake_soil_rows": purged_fake_soil,
        "telemetry_rows_upserted": upserted,
        "total_db_telemetry_rows": total_rows,
        "elapsed_seconds": round(time.perf_counter() - t0, 2),
    }


if __name__ == "__main__":
    print(json.dumps(seed_zone1_real_climate_and_purge_fakes(), indent=2))
