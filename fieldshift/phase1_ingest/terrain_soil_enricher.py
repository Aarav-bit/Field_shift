"""Micro-topography DEM elevation grid & real ISRIC SoilGrids enricher (zero fake fallbacks)."""

from __future__ import annotations

import json
import math
import time
from typing import Any

import numpy as np
import requests

from config.settings import PROJECT_ROOT

OPEN_METEO_ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
SOILGRIDS_QUERY_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query"

DEM_CACHE_DIR = PROJECT_ROOT / "data" / "interim" / "dem_cache"
SOIL_CACHE_DIR = PROJECT_ROOT / "data" / "interim" / "soilgrids_cache"


def fetch_dem_elevation_grid(
    bbox: list[float],
    grid_size: int = 8,
    timeout: int = 12,
) -> dict[str, Any]:
    """Fetch a 2D Copernicus DEM elevation matrix (m) with bounded retries (no fake fallback)."""
    t0 = time.perf_counter()
    DEM_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_key = f"{bbox[0]:.4f}_{bbox[1]:.4f}_{bbox[2]:.4f}_{bbox[3]:.4f}_{grid_size}.json"
    cache_file = DEM_CACHE_DIR / cache_key
    if cache_file.exists():
        cached = json.loads(cache_file.read_text(encoding="utf-8"))
        cached["latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        cached["cached"] = True
        return cached

    lon_min, lat_min, lon_max, lat_max = bbox
    lats = np.linspace(lat_max, lat_min, grid_size)
    lons = np.linspace(lon_min, lon_max, grid_size)

    flat_lats: list[float] = []
    flat_lons: list[float] = []
    for lat in lats:
        for lon in lons:
            flat_lats.append(round(float(lat), 6))
            flat_lons.append(round(float(lon), 6))

    last_exc: Exception | None = None
    elevations: list[float] = []
    for attempt in range(2):
        try:
            resp = requests.get(
                OPEN_METEO_ELEVATION_URL,
                params={
                    "latitude": ",".join(map(str, flat_lats)),
                    "longitude": ",".join(map(str, flat_lons)),
                },
                timeout=timeout,
            )
            resp.raise_for_status()
            elevations = resp.json().get("elevation", [])
            if len(elevations) != grid_size * grid_size:
                raise ValueError("Unexpected DEM elevation grid length")
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(0.8)
    if last_exc is not None:
        raise last_exc

    grid = np.array(elevations, dtype=np.float32).reshape((grid_size, grid_size))
    min_m = float(np.min(grid))
    max_m = float(np.max(grid))
    relief_m = round(max_m - min_m, 2)

    dy_m = abs(lat_max - lat_min) * 111320.0 / max(1, grid_size - 1)
    dx_m = abs(lon_max - lon_min) * 111320.0 * math.cos(math.radians(lat_min)) / max(1, grid_size - 1)
    grad_y, grad_x = np.gradient(grid, dy_m, dx_m)
    slope_deg = float(np.mean(np.degrees(np.arctan(np.hypot(grad_x, grad_y)))))

    result = {
        "source": "Copernicus DEM (Open-Meteo Elevation)",
        "status": "ok",
        "cached": False,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        "grid_shape": [grid_size, grid_size],
        "min_elevation_m": round(min_m, 2),
        "max_elevation_m": round(max_m, 2),
        "relief_drop_m": relief_m,
        "mean_slope_deg": round(slope_deg, 2),
        "elevation_grid": [[round(float(v), 2) for v in row] for row in grid],
    }
    cache_file.write_text(json.dumps(result), encoding="utf-8")
    return result


def fetch_soilgrids_profile(
    lat: float,
    lon: float,
    soil_texture_hint: str = "Alluvial Loam",
    timeout: int = 10,
) -> dict[str, Any]:
    """Fetch real ISRIC SoilGrids v2.0 top-layer & rootzone soil physics with bounded retries."""
    t0 = time.perf_counter()
    SOIL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_file = SOIL_CACHE_DIR / f"{lat:.4f}_{lon:.4f}.json"
    if cache_file.exists():
        cached = json.loads(cache_file.read_text(encoding="utf-8"))
        if cached.get("status") == "ok" and "ISRIC SoilGrids" in str(cached.get("source", "")):
            cached["latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
            cached["cached"] = True
            return cached

    params = [
        ("lon", round(lon, 4)),
        ("lat", round(lat, 4)),
        ("property", "clay"),
        ("property", "sand"),
        ("property", "silt"),
        ("property", "soc"),
        ("property", "phh2o"),
        ("depth", "0-5cm"),
        ("depth", "15-30cm"),
        ("value", "mean"),
    ]

    last_exc: Exception | None = None
    layers: list[dict[str, Any]] = []
    for attempt in range(2):
        try:
            resp = requests.get(SOILGRIDS_QUERY_URL, params=params, timeout=timeout)
            resp.raise_for_status()
            layers = resp.json().get("properties", {}).get("layers", [])
            if not layers:
                raise ValueError("ISRIC SoilGrids returned empty layers")
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(1.0)
    if last_exc is not None:
        raise last_exc

    extracted: dict[str, dict[str, float | None]] = {}
    for layer in layers:
        name = layer.get("name")
        unit_conv = layer.get("unit_measure", {}).get("d_factor", 1) or 1
        depths = {}
        for d in layer.get("depths", []):
            raw_val = d.get("values", {}).get("mean")
            depths[d.get("label")] = (
                round(float(raw_val) / float(unit_conv), 2) if raw_val is not None else None
            )
        extracted[name] = depths

    surface = {
        "clay_pct": extracted.get("clay", {}).get("0-5cm"),
        "sand_pct": extracted.get("sand", {}).get("0-5cm"),
        "silt_pct": extracted.get("silt", {}).get("0-5cm"),
        "soil_organic_carbon_g_kg": extracted.get("soc", {}).get("0-5cm"),
        "ph": extracted.get("phh2o", {}).get("0-5cm"),
    }
    if all(v is None for v in surface.values()):
        raise ValueError(f"ISRIC SoilGrids has no mapped topsoil pixel at ({lat:.4f}, {lon:.4f})")

    result = {
        "source": "ISRIC SoilGrids v2.0 (250m)",
        "status": "ok",
        "cached": False,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        "surface_0_5cm": surface,
        "rootzone_15_30cm": {
            "clay_pct": extracted.get("clay", {}).get("15-30cm"),
            "sand_pct": extracted.get("sand", {}).get("15-30cm"),
            "soil_organic_carbon_g_kg": extracted.get("soc", {}).get("15-30cm"),
            "ph": extracted.get("phh2o", {}).get("15-30cm"),
        },
    }
    cache_file.write_text(json.dumps(result), encoding="utf-8")
    return result
