"""Sentinel-2 L2A 10m STAC COG client aligned pixel-for-pixel to Web Mercator (EPSG:3857)."""

from __future__ import annotations

import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform_bounds
import requests

from config.settings import PROJECT_ROOT, settings
from phase1_ingest.biophysical_features import (
    compute_spectral_indices,
    detect_field_prep_state,
)

# Valid SCL classes: 4=Vegetation, 5=Bare Soil/Not Vegetated, 6=Water, 7=Unclassified
VALID_SCL_CLASSES = {4, 5, 6, 7}
S2_CACHE_DIR = PROJECT_ROOT / "data" / "interim" / "sentinel2_cache"
REPROJ_VERSION = 2


def _gdal_env() -> rasterio.Env:
    return rasterio.Env(
        AWS_NO_SIGN_REQUEST="YES",
        GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
        CHECK_WITH_INVERT_PROJ="YES",
        GDAL_HTTP_VERSION="1.1",
        CPL_VSIL_CURL_USE_HEAD="NO",
        CPL_VSIL_CURL_CHUNK_SIZE="262144",
        VSI_CACHE="TRUE",
        GDAL_HTTP_MAX_RETRY="3",
        GDAL_HTTP_RETRY_DELAY="1",
        GDAL_HTTP_TIMEOUT="25",
    )


def _compute_3857_grid(bbox: list[float], scale_mult: int = 1) -> tuple[Any, int, int]:
    """Compute exact EPSG:3857 north-aligned transform matching Esri aerial crop."""
    lon_min, lat_min, lon_max, lat_max = bbox
    left_m, bottom_m, right_m, top_m = transform_bounds(
        "EPSG:4326", "EPSG:3857", lon_min, lat_min, lon_max, lat_max, densify_pts=21
    )
    width = max(48, min(160, round((right_m - left_m) / 10.0))) * scale_mult
    height = max(48, min(160, round((top_m - bottom_m) / 10.0))) * scale_mult
    dst_transform = from_bounds(left_m, bottom_m, right_m, top_m, width, height)
    return dst_transform, int(height), int(width)


def _validate_stac_asset_url(href: str) -> str:
    """Ensure Sentinel-2 STAC asset URLs are HTTPS from an allowlisted STAC/COG host."""
    raw = str(href or "").strip()
    if not raw or raw.startswith("/vsi"):
        raise ValueError("Rejected non-HTTPS or VSI raster asset URI")
    parsed = urlsplit(raw)
    if parsed.scheme != "https" or parsed.username or parsed.password or not parsed.hostname:
        raise ValueError(f"Invalid Sentinel-2 asset URL scheme or authority: {parsed.scheme!r}")
    host = parsed.hostname.lower()
    allowed = [h.lower() for h in settings.stac_allowed_asset_hosts]
    if not any(host == a or host.endswith(f".{a}") for a in allowed):
        raise ValueError(f"Disallowed Sentinel-2 asset host: {host}")
    return raw


def _validate_scene_id(scene_id: Any) -> str:
    sid = str(scene_id or "").strip()
    if not sid or not re.fullmatch(r"[A-Za-z0-9_.-]{1,120}", sid):
        raise ValueError(f"Invalid Sentinel-2 scene identifier: {sid!r}")
    return sid


def _read_cog_3857(
    href: str,
    dst_transform: Any,
    height: int,
    width: int,
    resampling: Resampling = Resampling.bilinear,
    bands: int | list[int] = 1,
) -> np.ndarray:
    """Warp remote Sentinel-2 COG directly into EPSG:3857 parcel grid with bounded retries."""
    safe_href = _validate_stac_asset_url(href)
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            with _gdal_env():
                with rasterio.open(safe_href) as src:
                    with WarpedVRT(
                        src,
                        crs="EPSG:3857",
                        transform=dst_transform,
                        width=width,
                        height=height,
                        resampling=resampling,
                    ) as vrt:
                        return vrt.read(bands)
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(1.0)
    assert last_exc is not None
    raise last_exc


def check_latest_sentinel2_scene_meta(
    bbox: list[float],
    max_cloud_pct: int | None = None,
    timeout: int = 10,
) -> dict[str, Any] | None:
    """Lightweight STAC metadata probe (<0.5s) checking newest clear scene ID."""
    cloud_limit = max_cloud_pct if max_cloud_pct is not None else settings.sentinel_max_cloud_pct
    search_payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "query": {"eo:cloud_cover": {"lt": cloud_limit}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
        "limit": 1,
    }
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            resp = requests.post(
                f"{settings.sentinel_stac_url.rstrip('/')}/search",
                json=search_payload,
                timeout=timeout,
            )
            resp.raise_for_status()
            features = resp.json().get("features", [])
            if not features:
                return None
            feat = features[0]
            return {
                "scene_id": feat.get("id"),
                "scene_datetime": feat.get("properties", {}).get("datetime"),
                "scene_cloud_cover_pct": feat.get("properties", {}).get("eo:cloud_cover"),
                "feature": feat,
            }
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(0.8)
    assert last_exc is not None
    raise last_exc


def get_cached_sentinel_rgb_path(scene_id: str, bbox: list[float]) -> Path | None:
    """Return cached EPSG:3857 same-pass Sentinel-2 True Color RGB path if available."""
    stem = f"{scene_id}_{bbox[0]:.4f}_{bbox[1]:.4f}_{bbox[2]:.4f}_{bbox[3]:.4f}_v{REPROJ_VERSION}"
    p = S2_CACHE_DIR / f"rgb_{stem}.jpg"
    return p if p.exists() and p.stat().st_size > 1000 else None


def fetch_sentinel2_parcel_grid(
    bbox: list[float],
    max_cloud_pct: int | None = None,
    timeout: int = 18,
) -> dict[str, Any]:
    """Fetch latest clear Sentinel-2 L2A scene reprojected to EPSG:3857 and compute NDVI/NDWI/BSI."""
    t0 = time.perf_counter()
    cloud_limit = max_cloud_pct if max_cloud_pct is not None else settings.sentinel_max_cloud_pct
    search_payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "query": {"eo:cloud_cover": {"lt": cloud_limit}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
        "limit": 3,
    }

    features: list[dict[str, Any]] = []
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            resp = requests.post(
                f"{settings.sentinel_stac_url.rstrip('/')}/search",
                json=search_payload,
                timeout=timeout,
            )
            resp.raise_for_status()
            features = resp.json().get("features", [])
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(1.0)
    if last_exc is not None:
        raise last_exc

    if not features:
        return {
            "source": "ESA Copernicus Sentinel-2 L2A (Element84 STAC)",
            "status": "no_clear_scene",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "scene_id": None,
        }

    feat = features[0]
    scene_id = _validate_scene_id(feat.get("id"))
    assets = feat.get("assets", {})
    props = feat.get("properties", {})

    S2_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    stem = f"{scene_id}_{bbox[0]:.4f}_{bbox[1]:.4f}_{bbox[2]:.4f}_{bbox[3]:.4f}_v{REPROJ_VERSION}"
    cache_file = S2_CACHE_DIR / f"{stem}.json"
    rgb_file = S2_CACHE_DIR / f"rgb_{stem}.jpg"
    if cache_file.exists():
        cached = json.loads(cache_file.read_text(encoding="utf-8"))
        cached["latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        cached["cached"] = True
        return cached

    required_keys = ["blue", "red", "nir", "swir16", "scl"]
    missing = [k for k in required_keys if k not in assets]
    if missing:
        raise ValueError(f"Missing expected Sentinel-2 assets {missing} in scene {scene_id}")

    dst_transform, height, width = _compute_3857_grid(bbox, scale_mult=1)
    rgb_transform, rgb_h, rgb_w = _compute_3857_grid(bbox, scale_mult=2)

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_blue = pool.submit(_read_cog_3857, assets["blue"]["href"], dst_transform, height, width)
        f_red = pool.submit(_read_cog_3857, assets["red"]["href"], dst_transform, height, width)
        f_nir = pool.submit(_read_cog_3857, assets["nir"]["href"], dst_transform, height, width)
        f_swir = pool.submit(_read_cog_3857, assets["swir16"]["href"], dst_transform, height, width)
        f_scl = pool.submit(
            _read_cog_3857, assets["scl"]["href"], dst_transform, height, width, Resampling.nearest
        )
        f_vis = (
            pool.submit(
                _read_cog_3857,
                assets["visual"]["href"],
                rgb_transform,
                rgb_h,
                rgb_w,
                Resampling.bilinear,
                [1, 2, 3],
            )
            if "visual" in assets
            else None
        )
        blue = f_blue.result()
        red = f_red.result()
        nir = f_nir.result()
        swir1 = f_swir.result()
        scl = f_scl.result()
        if f_vis is not None:
            try:
                vis_arr = np.transpose(f_vis.result(), (1, 2, 0)).astype(np.uint8)
                Image.fromarray(vis_arr, mode="RGB").save(rgb_file, format="JPEG", quality=92)
            except Exception:
                pass

    indices = compute_spectral_indices(blue=blue, red=red, nir=nir, swir1=swir1)
    valid_mask = np.isin(scl, list(VALID_SCL_CLASSES)) & (red > 0) & (nir > 0)
    valid_pct = round(float(np.mean(valid_mask) * 100.0), 1)
    if valid_pct <= 0.0:
        raise ValueError(f"Sentinel-2 scene {scene_id} has 0% cloud-free valid pixels inside parcel")

    ndvi = indices["ndvi"]
    ndwi = indices["ndwi"]
    bsi = indices["bsi"]

    mean_ndvi = round(float(np.mean(ndvi[valid_mask])), 4)
    mean_ndwi = round(float(np.mean(ndwi[valid_mask])), 4)
    mean_bsi = round(float(np.mean(bsi[valid_mask])), 4)
    min_ndvi = round(float(np.min(ndvi[valid_mask])), 4)
    max_ndvi = round(float(np.max(ndvi[valid_mask])), 4)

    # Physical vegetation-gated bare soil fraction (avoids flagging green crops where 20m SCL=5 bleeds)
    bare_mask = valid_mask & (ndvi < 0.25) & ((bsi > 0.02) | (scl == 5))
    bare_soil_pct = round(float(np.sum(bare_mask) / max(1, int(np.sum(valid_mask))) * 100.0), 1)
    prep_state = detect_field_prep_state(mean_ndvi, mean_bsi)

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    result = {
        "source": "ESA Copernicus Sentinel-2 L2A (10m EPSG:3857 Warped COG)",
        "status": "ok",
        "cached": False,
        "projection": "EPSG:3857",
        "reproj_version": REPROJ_VERSION,
        "has_overpass_rgb": rgb_file.exists(),
        "latency_ms": elapsed_ms,
        "scene_id": scene_id,
        "scene_datetime": props.get("datetime"),
        "scene_cloud_cover_pct": round(float(props.get("eo:cloud_cover", 0.0)), 4),
        "parcel_valid_pixel_pct": valid_pct,
        "grid_shape": [height, width],
        "pixel_count": int(height * width),
        "summary": {
            "mean_ndvi": mean_ndvi,
            "min_ndvi": min_ndvi,
            "max_ndvi": max_ndvi,
            "mean_ndwi": mean_ndwi,
            "mean_bsi": mean_bsi,
            "bare_soil_coverage_pct": bare_soil_pct,
            "detected_field_state": prep_state,
        },
        "grids": {
            "ndvi": [
                [round(float(v), 3) if valid_mask[r, c] else None for c, v in enumerate(row)]
                for r, row in enumerate(ndvi)
            ],
            "ndwi": [
                [round(float(v), 3) if valid_mask[r, c] else None for c, v in enumerate(row)]
                for r, row in enumerate(ndwi)
            ],
            "bsi": [
                [round(float(v), 3) if valid_mask[r, c] else None for c, v in enumerate(row)]
                for r, row in enumerate(bsi)
            ],
        },
    }
    cache_file.write_text(json.dumps(result), encoding="utf-8")
    return result
