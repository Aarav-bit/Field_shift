"""Agent 1: Multi-Resolution Data Acquisition & Verification Orchestrator."""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from config.settings import PROJECT_ROOT, settings
from phase1_ingest.live_weather_bridge import fetch_live_weather_bridge
from phase1_ingest.nasa_power_client import fetch_nasa_power_daily
from phase1_ingest.sentinel2_stac_client import fetch_sentinel2_parcel_grid
from phase1_ingest.terrain_soil_enricher import (
    fetch_dem_elevation_grid,
    fetch_soilgrids_profile,
)

SNAPSHOT_DIR = PROJECT_ROOT / "data" / "processed" / "agent1_snapshots"


def load_farmers_registry() -> list[dict[str, Any]]:
    """Load seeded Zone 1 farmer parcels from configuration."""
    data = json.loads(settings.farmers_registry_path.read_text(encoding="utf-8"))
    return data.get("farmers", [])


def get_farmer_by_id(farmer_id: str) -> dict[str, Any]:
    """Look up a farmer parcel by farmer_id, raising KeyError if missing."""
    for farmer in load_farmers_registry():
        if farmer["farmer_id"] == farmer_id:
            return farmer
    raise KeyError(f"Farmer '{farmer_id}' not found in registry")


class Agent1DataFetcher:
    """Executes the n8n-style multi-node acquisition workflow for one farmer parcel."""

    NODE_DEFS = [
        {"id": "trigger", "label": "Parcel Trigger", "subtitle": "Registry & BBox"},
        {"id": "nasa_power", "label": "NASA POWER", "subtitle": "Daily Climate & MERRA-2"},
        {"id": "live_weather", "label": "Live Bridge", "subtitle": "Open-Meteo T-3..+7d"},
        {"id": "dem_terrain", "label": "Copernicus DEM", "subtitle": "30m Micro-Slope"},
        {"id": "soilgrids", "label": "ISRIC SoilGrids", "subtitle": "250m Clay/SOC/pH"},
        {"id": "sentinel2", "label": "Sentinel-2 10m", "subtitle": "STAC COG Pixels"},
        {"id": "fusion_qa", "label": "Biophysical QA", "subtitle": "Fusion & Prep Check"},
    ]

    def run(
        self,
        farmer_id: str,
        on_node_update: Callable[[str, str, dict[str, Any]], None] | None = None,
    ) -> dict[str, Any]:
        """Execute all Agent 1 acquisition nodes sequentially with live status callbacks."""
        run_started = datetime.now(timezone.utc).isoformat()
        t_total = time.perf_counter()
        farmer = get_farmer_by_id(farmer_id)
        lat = float(farmer["centroid"]["lat"])
        lon = float(farmer["centroid"]["lon"])
        bbox = list(farmer["bbox"])

        node_results: dict[str, dict[str, Any]] = {}

        def emit(node_id: str, status: str, detail: dict[str, Any]) -> None:
            node_results[node_id] = {"status": status, **detail}
            if on_node_update:
                on_node_update(node_id, status, node_results[node_id])

        # Node 0: Trigger
        emit(
            "trigger",
            "success",
            {
                "latency_ms": 1.0,
                "summary": f"{farmer['farmer_name']} ({farmer['block']}, {farmer['district']})",
                "output": farmer,
            },
        )

        # Node 1: NASA POWER
        nasa_res = self._exec_node("nasa_power", emit, lambda: fetch_nasa_power_daily(lat, lon, lookback_days=21))

        # Node 2: Live Weather Bridge
        live_res = self._exec_node("live_weather", emit, lambda: fetch_live_weather_bridge(lat, lon))

        # Node 3: Copernicus DEM
        dem_res = self._exec_node("dem_terrain", emit, lambda: fetch_dem_elevation_grid(bbox, grid_size=8))

        # Node 4: SoilGrids
        soil_res = self._exec_node("soilgrids", emit, lambda: fetch_soilgrids_profile(lat, lon))

        # Node 5: Sentinel-2 10m STAC
        s2_res = self._exec_node("sentinel2", emit, lambda: fetch_sentinel2_parcel_grid(bbox))

        # Node 6: Biophysical Fusion & Verification
        emit("fusion_qa", "running", {"summary": "Verifying multi-resolution fusion..."})
        t_qa = time.perf_counter()
        latest_nasa = (nasa_res or {}).get("latest_record") or {}
        s2_sum = (s2_res or {}).get("summary") or {}
        dem_ok = (dem_res or {}).get("status") == "ok"
        s2_ok = (s2_res or {}).get("status") == "ok"

        health_summary = {
            "farmer_id": farmer_id,
            "parcel_name": farmer["parcel_name"],
            "all_core_sources_ok": bool(latest_nasa and live_res and dem_ok and s2_ok),
            "latest_nasa_date": latest_nasa.get("date"),
            "nasa_rootzone_wetness": latest_nasa.get("rootzone_soil_moisture_0_100cm"),
            "nasa_cwsi": latest_nasa.get("cwsi"),
            "forecast_frost_days": (live_res or {}).get("frost_alert_days", 0),
            "forecast_heat_days": (live_res or {}).get("heat_alert_days", 0),
            "dem_relief_m": (dem_res or {}).get("relief_drop_m"),
            "soil_ph": ((soil_res or {}).get("surface_0_5cm") or {}).get("ph"),
            "soil_soc_g_kg": ((soil_res or {}).get("surface_0_5cm") or {}).get("soil_organic_carbon_g_kg"),
            "sentinel2_scene_date": (s2_res or {}).get("scene_datetime"),
            "sentinel2_grid_shape": (s2_res or {}).get("grid_shape"),
            "parcel_mean_ndvi": s2_sum.get("mean_ndvi"),
            "parcel_mean_bsi": s2_sum.get("mean_bsi"),
            "detected_field_state": s2_sum.get("detected_field_state", "Unknown"),
        }
        emit(
            "fusion_qa",
            "success" if health_summary["all_core_sources_ok"] else "degraded",
            {
                "latency_ms": round((time.perf_counter() - t_qa) * 1000, 1),
                "summary": f"Field State: {health_summary['detected_field_state']} (NDVI {health_summary['parcel_mean_ndvi']})",
                "output": health_summary,
            },
        )

        SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
        snapshot_path = SNAPSHOT_DIR / f"{farmer_id}_latest.json"
        full_result = {
            "farmer": farmer,
            "run_started_utc": run_started,
            "total_duration_ms": round((time.perf_counter() - t_total) * 1000, 1),
            "health_summary": health_summary,
            "nodes": node_results,
        }
        snapshot_path.write_text(json.dumps(full_result, indent=2), encoding="utf-8")
        full_result["snapshot_path"] = str(snapshot_path)
        return full_result

    def _exec_node(
        self,
        node_id: str,
        emit: Callable[[str, str, dict[str, Any]], None],
        fn: Callable[[], dict[str, Any]],
    ) -> dict[str, Any] | None:
        emit(node_id, "running", {"summary": "Querying remote endpoint..."})
        try:
            res = fn()
            status = "success" if res.get("status") == "ok" else "degraded"
            emit(
                node_id,
                status,
                {
                    "latency_ms": res.get("latency_ms"),
                    "summary": self._summarize_node(node_id, res),
                    "output": res,
                },
            )
            return res
        except Exception as exc:
            emit(
                node_id,
                "error",
                {
                    "latency_ms": 0.0,
                    "summary": f"Failed: {exc}",
                    "output": {"error": str(exc)},
                },
            )
            return None

    @staticmethod
    def _summarize_node(node_id: str, res: dict[str, Any]) -> str:
        if node_id == "nasa_power":
            latest = res.get("latest_record") or {}
            return f"{res.get('record_count', 0)} days | Latest {latest.get('date')}: {latest.get('temp_mean_C')}°C, CWSI {latest.get('cwsi')}"
        if node_id == "live_weather":
            return f"{res.get('record_count', 0)} days | Rain {res.get('forecast_rain_total_mm')}mm, Frost alerts: {res.get('frost_alert_days')}"
        if node_id == "dem_terrain":
            return f"{res.get('min_elevation_m')}–{res.get('max_elevation_m')}m (Relief {res.get('relief_drop_m')}m)"
        if node_id == "soilgrids":
            s = res.get("surface_0_5cm") or {}
            if res.get("status") != "ok":
                return "SoilGrids degraded/timeout"
            return f"Clay {s.get('clay_pct')}% | SOC {s.get('soil_organic_carbon_g_kg')} g/kg | pH {s.get('ph')}"
        if node_id == "sentinel2":
            sm = res.get("summary") or {}
            shape = res.get("grid_shape") or [0, 0]
            return f"{shape[0]}x{shape[1]} px | NDVI {sm.get('mean_ndvi')} | BSI {sm.get('mean_bsi')}"
        return str(res.get("status", "ok"))
