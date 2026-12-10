"""Tests for cloud Gemini LLM support & safe key handling in AI Agent 3."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config.settings import settings
from phase2_backend.ollama_advisor import OllamaAgronomistAgent


def _sample_inputs():
    parcel = {
        "area": "Daurala Sugar Basin Central",
        "city": "Meerut",
        "current_rotation": "Sugarcane / Wheat",
    }
    s2 = {"summary": {"detected_field_state": "Healthy Crop Canopy", "mean_ndvi": 0.62}}
    soil = {"surface_0_5cm": {"ph": 7.3, "soil_organic_carbon_g_kg": 16.2}}
    pred = {
        "current_crop": "Sugarcane / Wheat",
        "stress_diagnosis": {"predicted_driver": "Mild Heat Stress", "confidence_pct": 88.5},
        "parcel_quadrant_diagnostics": {"weakest_zone": "South-West"},
        "climate_shift_delta": {"delta_temp_max_C": 0.4},
        "irrigation_urgency": "Moderate",
    }
    rot = {
        "priority_used": "save_water",
        "farmer_verdict": {
            "suitability_status": "Good Fit",
            "plain_english_summary": "Steady moisture baseline.",
        },
        "ranked_4_rotations": [
            {"crop_rotation": "Sugarcane / Wheat", "tradeoffs": {"water": "High"}},
            {"crop_rotation": "Maize / Wheat / Moong", "tradeoffs": {"water": "Saves 30%"}},
        ],
    }
    return parcel, s2, soil, pred, rot


def test_gemini_live_synthesis_uses_header_key_and_json():
    agent = OllamaAgronomistAgent()
    parcel, s2, soil, pred, rot = _sample_inputs()
    sample_json = {
        "area_summary": "Field shows mild heat stress with moderate irrigation urgency.",
        "climate_outlook": "Temps remain 0.4C above baseline with no severe hazards.",
        "quadrant_action": "Inspect South-West moisture levels before watering.",
        "rotation_rationale": "Consider Maize / Wheat / Moong to cut water use.",
        "immediate_farmer_checklist": ["Check SW corner", "Skip extra spray", "Test soil"],
    }
    mock_resp = MagicMock()
    mock_resp.raise_for_status.return_value = None
    mock_resp.json.return_value = {
        "candidates": [{"content": {"parts": [{"text": json.dumps(sample_json)}]}}]
    }

    with (
        patch.object(settings, "gemini_api_key", "AIza-fake-test-secret"),
        patch.object(settings, "gemini_model", "gemini-3.5-flash-lite"),
        patch("phase2_backend.ollama_advisor.requests.post", return_value=mock_resp) as mock_post,
    ):
        res = agent.synthesize(parcel, s2, soil, pred, rot, {"show_hazard_banner": False})

    assert res["status"] == "ok"
    assert res["mode"] == "gemini_live"
    assert res["model"] == "gemini-3.5-flash-lite"
    assert res["advisory"]["area_summary"] == sample_json["area_summary"]
    called_url = mock_post.call_args.args[0]
    called_headers = mock_post.call_args.kwargs["headers"]
    assert "AIza-fake-test-secret" not in called_url
    assert called_headers["x-goog-api-key"] == "AIza-fake-test-secret"


def test_gemini_failure_falls_back_without_exposing_key():
    agent = OllamaAgronomistAgent()
    parcel, s2, soil, pred, rot = _sample_inputs()

    with (
        patch.object(settings, "gemini_api_key", "AIza-secret-should-not-leak"),
        patch.object(settings, "gemini_model", "gemini-3.5-flash-lite"),
        patch("phase2_backend.ollama_advisor.requests.post", side_effect=RuntimeError("boom")),
    ):
        res = agent.synthesize(parcel, s2, soil, pred, rot, {"show_hazard_banner": False})

    assert res["status"] == "degraded"
    assert res["mode"] == "deterministic_fallback"
    assert "AIza-secret-should-not-leak" not in json.dumps(res)


def test_gemini_http_error_surfaces_status_without_leaking_key():
    import requests as req_lib

    agent = OllamaAgronomistAgent()
    parcel, s2, soil, pred, rot = _sample_inputs()

    fake_resp = MagicMock()
    fake_resp.status_code = 400
    fake_resp.json.return_value = {
        "error": {
            "status": "INVALID_ARGUMENT",
            "message": "API key AIzaSecretKey123456 is not valid.",
        }
    }
    http_err = req_lib.HTTPError("400 Client Error", response=fake_resp)

    with (
        patch.object(settings, "gemini_api_key", "AIzaSecretKey123456"),
        patch.object(settings, "gemini_model", "gemini-3.5-flash-lite"),
        patch("phase2_backend.ollama_advisor.requests.post", side_effect=http_err),
    ):
        res = agent.synthesize(parcel, s2, soil, pred, rot, {"show_hazard_banner": False})

    assert res["status"] == "degraded"
    assert "HTTP 400" in res["error"]
    assert "INVALID_ARGUMENT" in res["error"]
    assert "AIzaSecretKey123456" not in res["error"]
