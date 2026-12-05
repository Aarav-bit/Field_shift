"""Biophysical feature engineering shared by Phase 1 ingestion and Phase 2 sync agent."""

from __future__ import annotations

import math
import numpy as np


def compute_vpd_kpa(temp_mean_c: float, rh_pct: float) -> float:
    """Compute atmospheric Vapor Pressure Deficit (kPa) using Tetens saturation vapor pressure."""
    e_sat = 0.61078 * math.exp((17.27 * temp_mean_c) / (temp_mean_c + 237.3))
    rh_clamped = max(0.0, min(100.0, rh_pct))
    return round(max(0.0, e_sat * (1.0 - rh_clamped / 100.0)), 4)


def compute_gdd(temp_max_c: float, temp_min_c: float, base_c: float = 5.0) -> float:
    """Compute daily Growing Degree Days above crop base temperature."""
    t_avg = (temp_max_c + temp_min_c) / 2.0
    return round(max(0.0, t_avg - base_c), 2)


def compute_paw_and_cwsi(
    gwetroot: float, wilting_point: float = 0.15, field_capacity: float = 0.85
) -> tuple[float, float]:
    """Compute Plant Available Water (PAW) fraction and Crop Water Stress Index (CWSI)."""
    paw = (gwetroot - wilting_point) / (field_capacity - wilting_point)
    paw_clamped = round(max(0.0, min(1.0, paw)), 4)
    cwsi = round(1.0 - paw_clamped, 4)
    return paw_clamped, cwsi


def compute_spectral_indices(
    blue: np.ndarray, red: np.ndarray, nir: np.ndarray, swir1: np.ndarray
) -> dict[str, np.ndarray]:
    """Compute 10m-20m Sentinel-2 NDVI, NDWI, and Bare Soil Index (BSI) arrays safely."""
    eps = 1e-6
    b = blue.astype(np.float32)
    r = red.astype(np.float32)
    n = nir.astype(np.float32)
    s = swir1.astype(np.float32)

    ndvi = np.clip((n - r) / (n + r + eps), -1.0, 1.0)
    ndwi = np.clip((n - s) / (n + s + eps), -1.0, 1.0)
    bsi = np.clip(((s + r) - (n + b)) / ((s + r) + (n + b) + eps), -1.0, 1.0)
    return {"ndvi": ndvi, "ndwi": ndwi, "bsi": bsi}


def detect_field_prep_state(mean_ndvi: float, mean_bsi: float) -> str:
    """Classify parcel phenological surface state from optical NDVI and Bare Soil Index."""
    if mean_ndvi < 0.25 and mean_bsi > 0.05:
        return "Bare Soil / Active Tillage Preparation"
    if mean_ndvi < 0.35:
        return "Sowing / Early Emergence Window"
    if mean_ndvi >= 0.65:
        return "Peak Vegetative Canopy"
    return "Moderate Active Growth / Maturation"
