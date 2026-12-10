"""Sub-meter aerial satellite basemap tile stitcher cropped strictly to parcel bbox."""

from __future__ import annotations

import io
import math
import os
import threading
from pathlib import Path
import requests
from PIL import Image

from config.settings import PROJECT_ROOT

AERIAL_CACHE_DIR = PROJECT_ROOT / "data" / "interim" / "aerial_cache"
ESRI_WORLD_IMAGERY_TILE = (
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
)

_LOCKS_GUARD = threading.Lock()
_FARMER_LOCKS: dict[str, threading.Lock] = {}


def _lock_for(farmer_id: str) -> threading.Lock:
    with _LOCKS_GUARD:
        lock = _FARMER_LOCKS.get(farmer_id)
        if lock is None:
            lock = threading.Lock()
            _FARMER_LOCKS[farmer_id] = lock
        return lock


def _deg2tile_float(lat_deg: float, lon_deg: float, zoom: int) -> tuple[float, float]:
    lat_rad = math.radians(lat_deg)
    n = 2.0 ** zoom
    xtile = (lon_deg + 180.0) / 360.0 * n
    ytile = (1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n
    return xtile, ytile


def fetch_stitched_aerial_photo(
    farmer_id: str,
    bbox: list[float],
    zoom: int = 17,
    timeout: int = 12,
) -> Path:
    """Download and crop Esri World Imagery RGB tiles strictly to [lon_min, lat_min, lon_max, lat_max]."""
    AERIAL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    out_path = AERIAL_CACHE_DIR / f"{farmer_id}_z{zoom}.jpg"
    if out_path.exists() and out_path.stat().st_size > 2000:
        return out_path

    with _lock_for(f"{farmer_id}_z{zoom}"):
        if out_path.exists() and out_path.stat().st_size > 2000:
            return out_path

        lon_min, lat_min, lon_max, lat_max = bbox
        x_left, y_top = _deg2tile_float(lat_max, lon_min, zoom)
        x_right, y_bottom = _deg2tile_float(lat_min, lon_max, zoom)

        x0, x1 = int(math.floor(x_left)), int(math.floor(x_right))
        y0, y1 = int(math.floor(y_top)), int(math.floor(y_bottom))

        # Clamp tile grid span to safe limits
        if (x1 - x0 + 1) * (y1 - y0 + 1) > 25:
            raise ValueError("Bounding box spans too many aerial tiles")

        stitched = Image.new("RGB", ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
        session = requests.Session()
        session.headers.update({"User-Agent": "FieldShift-Research/1.0"})

        for tx in range(x0, x1 + 1):
            for ty in range(y0, y1 + 1):
                url = ESRI_WORLD_IMAGERY_TILE.format(z=zoom, y=ty, x=tx)
                resp = session.get(url, timeout=timeout)
                resp.raise_for_status()
                tile_img = Image.open(io.BytesIO(resp.content)).convert("RGB")
                stitched.paste(tile_img, ((tx - x0) * 256, (ty - y0) * 256))

        left_px = max(0, round((x_left - x0) * 256))
        top_px = max(0, round((y_top - y0) * 256))
        right_px = min(stitched.width, round((x_right - x0) * 256))
        bottom_px = min(stitched.height, round((y_bottom - y0) * 256))

        cropped = stitched.crop((left_px, top_px, right_px, bottom_px))
        tmp_path = AERIAL_CACHE_DIR / f"{farmer_id}_z{zoom}.{threading.get_ident()}.tmp.jpg"
        cropped.save(tmp_path, format="JPEG", quality=92)
        os.replace(tmp_path, out_path)
        return out_path
