"""Verification tests for Field Shift biophysical equations and config registry."""

import json
import numpy as np
from config.settings import settings
from phase1_ingest.biophysical_features import (
    compute_gdd,
    compute_paw_and_cwsi,
    compute_spectral_indices,
    compute_vpd_kpa,
    detect_field_prep_state,
)


def test_registry_and_crop_kb_load():
    farmers = json.loads(settings.farmers_registry_path.read_text(encoding="utf-8"))
    kb = json.loads(settings.crop_kb_path.read_text(encoding="utf-8"))
    assert len(farmers["farmers"]) == 245
    assert farmers["cities_count"] == 11
    assert all(len(f["bbox"]) == 4 for f in farmers["farmers"])
    assert len(kb["rotation_scenarios"]) >= 4


def test_biophysical_calculations():
    vpd = compute_vpd_kpa(temp_mean_c=30.0, rh_pct=40.0)
    assert 2.4 < vpd < 2.7  # High stomatal closure stress range

    assert compute_gdd(30.0, 10.0, base_c=5.0) == 15.0
    assert compute_gdd(4.0, 2.0, base_c=5.0) == 0.0

    paw, cwsi = compute_paw_and_cwsi(0.50)
    assert abs(paw - 0.5) < 1e-4
    assert abs(cwsi - 0.5) < 1e-4


def test_spectral_indices_and_field_prep():
    blue = np.array([[500.0, 400.0]])
    red = np.array([[1200.0, 400.0]])
    nir = np.array([[1400.0, 3600.0]])
    swir1 = np.array([[2200.0, 1000.0]])

    out = compute_spectral_indices(blue, red, nir, swir1)
    assert out["bsi"][0, 0] > 0.05  # Bare soil pixel
    assert out["ndvi"][0, 1] > 0.70  # Dense vegetation pixel

    assert detect_field_prep_state(0.18, 0.14) == "Bare Soil / Active Tillage Preparation"
    assert detect_field_prep_state(0.75, -0.15) == "Peak Vegetative Canopy"
