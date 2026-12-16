"""Farmer-centric Crop Suitability, Next-Season Successor Planner, and Grounded Bilingual Chatbot."""

from __future__ import annotations

import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any

import requests

from config.settings import PROJECT_ROOT, settings
from phase1_ingest.agent1_fetcher import get_farmer_by_id
from phase2_backend.database import get_db_session
from phase2_backend.models import DailyTelemetry, FarmParcel, ParcelHeatmap, WorkflowRun
from phase2_backend.prediction_agent import PredictionAgent
from phase2_backend.rotation_engine import Agent3RotationAdvisor

KB_PATH = PROJECT_ROOT / "config" / "crop_rotation_kb.json"

CROP_CATALOG: list[dict[str, Any]] = [
    {
        "id": "wheat",
        "en": "Wheat",
        "hi": "गेहूँ",
        "season": "Rabi",
        "season_en": "Rabi (Nov – Apr)",
        "season_hi": "रबी (नवंबर – अप्रैल)",
        "kb_key": "wheat_hd3086",
        "model_system": "Wheat / Mustard",
        "family": "cereal",
        "ideal_months": [11, 12, 1, 2, 3, 4],
        "sowing_months": [11, 12],
    },
    {
        "id": "paddy",
        "en": "Paddy / Rice",
        "hi": "धान / चावल",
        "season": "Kharif",
        "season_en": "Kharif (Jun – Oct)",
        "season_hi": "खरीफ (जून – अक्टूबर)",
        "kb_key": "paddy_non_basmati",
        "model_system": "Paddy / Sugarcane",
        "family": "cereal",
        "ideal_months": [6, 7, 8, 9, 10],
        "sowing_months": [6, 7],
    },
    {
        "id": "sugarcane",
        "en": "Sugarcane",
        "hi": "गन्ना",
        "season": "Annual",
        "season_en": "Year-Round (Feb / Oct Plant)",
        "season_hi": "सालाना (फरवरी / अक्टूबर बुवाई)",
        "kb_key": "sugarcane_monoculture",
        "model_system": "Sugarcane / Wheat",
        "family": "cane",
        "ideal_months": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        "sowing_months": [2, 3, 10],
    },
    {
        "id": "mustard",
        "en": "Indian Mustard",
        "hi": "सरसों",
        "season": "Rabi",
        "season_en": "Rabi (Oct – Mar)",
        "season_hi": "रबी (अक्टूबर – मार्च)",
        "kb_key": "mustard_pusa",
        "model_system": "Mustard / Wheat / Pulses",
        "family": "oilseed",
        "ideal_months": [10, 11, 12, 1, 2, 3],
        "sowing_months": [10, 11],
    },
    {
        "id": "maize",
        "en": "Maize",
        "hi": "मक्का",
        "season": "Kharif",
        "season_en": "Kharif / Spring (Jun – Oct)",
        "season_hi": "खरीफ / वसंत (जून – अक्टूबर)",
        "kb_key": "maize_kharif",
        "model_system": "Wheat / Maize / Mustard",
        "family": "cereal",
        "ideal_months": [6, 7, 8, 9, 10, 2, 3],
        "sowing_months": [6, 7, 2],
    },
    {
        "id": "moong",
        "en": "Moongbean / Pulses",
        "hi": "मूंग / दलहन",
        "season": "Zaid",
        "season_en": "Zaid / Summer (Mar – Jun)",
        "season_hi": "ज़ायद / गर्मी (मार्च – जून)",
        "kb_key": "moongbean_summer",
        "model_system": "Wheat / Pulses",
        "family": "legume",
        "ideal_months": [3, 4, 5, 6, 7, 8],
        "sowing_months": [3, 4, 7],
    },
    {
        "id": "berseem",
        "en": "Berseem / Fodder",
        "hi": "बरसीम / चारा",
        "season": "Rabi",
        "season_en": "Rabi / Zaid Forage (Oct – May)",
        "season_hi": "रबी / ज़ायद चारा (अक्टूबर – मई)",
        "kb_key": "berseem_fodder",
        "model_system": "Sugarcane / Fodder",
        "family": "legume",
        "ideal_months": [10, 11, 12, 1, 2, 3, 4],
        "sowing_months": [10, 11],
    },
    {
        "id": "potato",
        "en": "Potato",
        "hi": "आलू",
        "season": "Rabi",
        "season_en": "Rabi (Oct – Feb)",
        "season_hi": "रबी (अक्टूबर – फरवरी)",
        "kb_key": "wheat_hd3086",
        "model_system": "Potato / Sugarcane / Wheat",
        "family": "tuber",
        "ideal_months": [10, 11, 12, 1, 2],
        "sowing_months": [10, 11],
        "custom_kb": {
            "display_name": "Potato (Rabi Cash Tuber)",
            "seasons": ["Rabi (Oct - Feb)"],
            "water_demand_mm": 450,
            "nitrogen_balance_kg_ha": -100,
            "soil_organic_matter_impact": "Needs loose loam and organic manure; sensitive to waterlogging.",
            "erosion_protection_score": 5,
            "root_depth_cm": 50,
            "heat_tolerance_C": 30.0,
            "frost_tolerance_C": 2.0,
            "functional_role": "Short-Duration High-Value Cash Crop",
            "market_liquidity": "High (Cold Storage + Regional Mandi)",
            "pest_risk_on_repeat": "High (Late Blight & Soil Nematodes if repeated)",
        },
    },
    {
        "id": "vegetables",
        "en": "Seasonal Vegetables",
        "hi": "मौसमी सब्ज़ियाँ",
        "season": "Zaid",
        "season_en": "All-Season / Zaid & Rabi",
        "season_hi": "बारहमासी / ज़ायद व रबी",
        "kb_key": "moongbean_summer",
        "model_system": "Vegetables / Wheat",
        "family": "horticulture",
        "ideal_months": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        "sowing_months": [2, 6, 9, 10],
        "custom_kb": {
            "display_name": "Seasonal Vegetables (Okra / Cucurbits / Greens)",
            "seasons": ["Zaid / Rabi / Kharif"],
            "water_demand_mm": 380,
            "nitrogen_balance_kg_ha": -75,
            "soil_organic_matter_impact": "Benefits strongly from compost & mulch.",
            "erosion_protection_score": 6,
            "root_depth_cm": 55,
            "heat_tolerance_C": 38.0,
            "frost_tolerance_C": 3.0,
            "functional_role": "High-Margin Cash Diversification",
            "market_liquidity": "Very High (Daily Local Mandi Cash)",
            "pest_risk_on_repeat": "Moderate (Rotate families to prevent wilt)",
        },
    },
]

_NEXT_CROP_RULES: dict[str, list[str]] = {
    "paddy": ["mustard", "wheat", "berseem", "potato", "moong"],
    "wheat": ["moong", "maize", "vegetables", "berseem", "sugarcane"],
    "sugarcane": ["moong", "wheat", "mustard", "berseem", "vegetables"],
    "mustard": ["moong", "maize", "vegetables", "paddy", "sugarcane"],
    "maize": ["mustard", "wheat", "potato", "berseem", "moong"],
    "moong": ["maize", "paddy", "mustard", "wheat", "vegetables"],
    "berseem": ["maize", "paddy", "moong", "vegetables"],
    "potato": ["moong", "maize", "vegetables", "wheat"],
    "vegetables": ["moong", "mustard", "maize", "wheat"],
}

_DRIVER_HI: dict[str, str] = {
    "Crop Ripening Phenology": "फसल पकने की अवस्था (कटाई के करीब)",
    "Extreme Heat & Soil Moisture Deficit": "अत्यधिक गर्मी और जड़ों में नमी की भारी कमी",
    "High Temperature (>35C)": "तेज़ तापमान (>35°C) — गर्मी का दबाव",
    "Inter-Season Transition": "दो मौसमों के बीच का समय (खेत खाली होने की अवधि)",
    "None (Optimal Agro-Environment)": "बढ़िया मौसम — फसल के लिए अनुकूल",
    "Normal Seasonal Growth": "सामान्य मौसमी बढ़वार",
    "Root-Zone Soil Drought": "जड़ क्षेत्र में सूखा (सिंचाई की ज़रूरत)",
}

_SAFE_MODEL_RE = re.compile(r"^[A-Za-z0-9._-]{2,64}$")


def _load_kb() -> dict[str, Any]:
    return json.loads(KB_PATH.read_text(encoding="utf-8"))


def _resolve_crop_entry(crop_input: str | None) -> dict[str, Any]:
    raw = (crop_input or "").strip().lower()
    if not raw:
        return CROP_CATALOG[0]
    for entry in CROP_CATALOG:
        if raw == entry["id"] or raw in entry["en"].lower() or raw in entry["hi"]:
            return entry
    # Match compound system names like "Sugarcane / Wheat" or "Basmati Rice / Wheat"
    keyword_map = [
        ("moong", "moong"),
        ("pulse", "moong"),
        ("dal", "moong"),
        ("mustard", "mustard"),
        ("sarson", "mustard"),
        ("maize", "maize"),
        ("makka", "maize"),
        ("paddy", "paddy"),
        ("rice", "paddy"),
        ("basmati", "paddy"),
        ("dhan", "paddy"),
        ("potato", "potato"),
        ("aloo", "potato"),
        ("berseem", "berseem"),
        ("fodder", "berseem"),
        ("vegetable", "vegetables"),
        ("sugarcane", "sugarcane"),
        ("cane", "sugarcane"),
        ("wheat", "wheat"),
    ]
    for kw, cid in keyword_map:
        if kw in raw:
            return next(c for c in CROP_CATALOG if c["id"] == cid)
    return CROP_CATALOG[2]  # Sugarcane default for Western UP


def _infer_season_label(month: int) -> tuple[str, str]:
    if month in (6, 7, 8, 9, 10):
        return "Kharif", "खरीफ"
    if month in (3, 4, 5):
        return "Zaid", "ज़ायद"
    return "Rabi", "रबी"


def _load_zone_snapshot(zone_id: str) -> dict[str, Any]:
    parcel = get_farmer_by_id(zone_id)
    with get_db_session() as db:
        parcel_db = db.get(FarmParcel, zone_id)
        tele_rows = (
            db.query(DailyTelemetry)
            .filter(DailyTelemetry.farmer_id == zone_id)
            .order_by(DailyTelemetry.date.desc())
            .limit(30)
            .all()
        )
        tele_rows.reverse()
        latest_hm = (
            db.query(ParcelHeatmap)
            .filter(ParcelHeatmap.farmer_id == zone_id)
            .order_by(ParcelHeatmap.id.desc())
            .first()
        )
        latest_run = (
            db.query(WorkflowRun)
            .filter(WorkflowRun.farmer_id == zone_id)
            .order_by(WorkflowRun.id.desc())
            .first()
        )

    soil_res = json.loads(parcel_db.soilgrids_json) if parcel_db and parcel_db.soilgrids_json else None
    hm_summary = json.loads(latest_hm.summary_json) if latest_hm and latest_hm.summary_json else None
    pred_saved = json.loads(latest_run.prediction_json) if latest_run and latest_run.prediction_json else None
    return {
        "parcel": parcel,
        "telemetry": tele_rows,
        "soilgrids": soil_res,
        "heatmap_summary": hm_summary,
        "saved_prediction": pred_saved,
    }


def _why_reason_hi(line: str) -> str:
    if "High daytime heat" in line:
        return "दिन का तापमान सुरक्षित सीमा से ऊपर है — दाने सिकुड़ने और गर्मी के तनाव का खतरा है।"
    if "Daytime temperature" in line:
        return "दिन का तापमान फसल के लिए सुरक्षित सीमा के अंदर है।"
    if "Deep root-zone soil moisture is low" in line:
        return "जड़ों (0-100 सेमी) में नमी कम है — फसल को हल्की सिंचाई की ज़रूरत है।"
    if "Deep soil moisture" in line:
        return "जड़ क्षेत्र में नमी संतोषजनक स्तर से ऊपर है।"
    if "High crop water demand/evaporation" in line:
        return "वाष्पीकरण (पानी की खपत) अधिक है — ज्यादा पानी वाली फसलें भूजल तेजी से घटाएंगी।"
    if "Evaporation flux is low" in line:
        return "वाष्पीकरण की दर कम है, जिससे खेत में नमी देर तक टिकेगी।"
    if "November inter-season transition" in line:
        return "नवंबर में खरीफ और रबी के बीच का समय है — खेत को खाली छोड़ने की बजाय कम अवधि की फसल लेना बेहतर है।"
    if "Low night temperature" in line:
        return "रात का तापमान काफी कम है — पाले/ठंड के प्रति संवेदनशील फसलों की निगरानी करें।"
    return line


class FarmerDecisionAdvisor:
    """Combines trained RF/DT Stress Predictor, Rotation Engine, and Agronomic KB."""

    def __init__(self) -> None:
        self.predictor = PredictionAgent()
        self.rotator = Agent3RotationAdvisor()
        self.kb = _load_kb()

    def get_crop_catalog(self) -> list[dict[str, Any]]:
        crops_kb = self.kb.get("crops", {})
        items = []
        for c in CROP_CATALOG:
            kb_info = c.get("custom_kb") or crops_kb.get(c["kb_key"], {})
            items.append(
                {
                    "id": c["id"],
                    "en": c["en"],
                    "hi": c["hi"],
                    "season": c["season"],
                    "season_en": c["season_en"],
                    "season_hi": c["season_hi"],
                    "water_demand_mm": kb_info.get("water_demand_mm", 450),
                    "nitrogen_balance_kg_ha": kb_info.get("nitrogen_balance_kg_ha", -80),
                    "heat_tolerance_C": kb_info.get("heat_tolerance_C", 36.0),
                    "frost_tolerance_C": kb_info.get("frost_tolerance_C", 2.0),
                    "functional_role": kb_info.get("functional_role", ""),
                    "market_liquidity": kb_info.get("market_liquidity", ""),
                }
            )
        return items

    def evaluate_crop_and_rotations(
        self,
        zone_id: str,
        crop: str | None = None,
        month: int | None = None,
        priority: str | None = None,
        temp_delta_c: float = 0.0,
        moisture_delta_pct: float = 0.0,
        rain_delta_mm: float = 0.0,
    ) -> dict[str, Any]:
        snap = _load_zone_snapshot(zone_id)
        parcel = snap["parcel"]
        tele: list[DailyTelemetry] = snap["telemetry"]
        soilgrids = snap["soilgrids"]
        hm_sum = snap["heatmap_summary"] or {}

        crop_entry = _resolve_crop_entry(crop or parcel.get("current_rotation"))
        kb_info = crop_entry.get("custom_kb") or self.kb["crops"].get(crop_entry["kb_key"], {})

        now_month = datetime.now().month
        target_month = int(month) if month and 1 <= int(month) <= 12 else now_month
        is_current_month = target_month == now_month
        season_en, season_hi = _infer_season_label(target_month)

        district = parcel.get("city") or parcel.get("district", "Meerut")
        baseline = self.predictor._get_baseline(district, target_month)

        today_iso = datetime.now().date().isoformat()
        latest_row = None
        for r in reversed(tele):
            if r.date <= today_iso:
                latest_row = r
                break
        if latest_row is None and tele:
            latest_row = tele[-1]

        recent_fcst = [r for r in tele if r.date >= today_iso][:14] or tele[-14:]
        rain_7d_base = sum((r.rainfall_mm or 0.0) for r in recent_fcst[:7])
        et0_7d_base = sum((r.et0_fao_mm or 3.5) for r in recent_fcst[:7])

        # Base weather values: live DB for current month, 5-yr NASA monthly baseline when exploring another season
        if is_current_month and latest_row is not None:
            tmax = float(latest_row.temp_max_c)
            tmin = float(latest_row.temp_min_c)
            tmean = float(latest_row.temp_mean_c)
            rh = float(latest_row.relative_humidity_pct or baseline.get("nasa_relative_humidity_pct", 60.0))
            root_m = float(
                latest_row.rootzone_wetness
                if latest_row.rootzone_wetness is not None
                else baseline.get("nasa_rootzone_soil_moisture_0_100cm", 0.48)
            )
            surf_m = float(
                latest_row.surface_wetness
                if latest_row.surface_wetness is not None
                else max(0.1, root_m - 0.05)
            )
            vpd = float(latest_row.vpd_kpa)
            et_flux = float(
                latest_row.et_flux
                if latest_row.et_flux is not None
                else baseline.get("nasa_evapotranspiration_flux_MJ", 1.3)
            )
            daily_rain = float(latest_row.rainfall_mm or 0.0)
            solar_mj = float(
                latest_row.solar_irradiance_mj
                if latest_row.solar_irradiance_mj is not None
                else baseline.get("nasa_solar_irradiance_MJ", 15.0)
            )
            wind_ms = float(latest_row.wind_speed_ms or baseline.get("nasa_wind_speed_ms", 2.0))
            data_basis = "live_telemetry"
        else:
            tmax = float(baseline["nasa_temp_max_C"])
            tmin = float(baseline["nasa_temp_min_C"])
            tmean = float(baseline["nasa_temp_mean_C"])
            rh = float(baseline["nasa_relative_humidity_pct"])
            root_m = float(baseline["nasa_rootzone_soil_moisture_0_100cm"])
            surf_m = float(baseline["nasa_surface_soil_moisture_0_5cm"])
            vpd = float(baseline["vapor_pressure_deficit_vpd_kpa"])
            et_flux = float(baseline["nasa_evapotranspiration_flux_MJ"])
            daily_rain = float(baseline["nasa_rainfall_mm"])
            solar_mj = float(baseline["nasa_solar_irradiance_MJ"])
            wind_ms = float(baseline["nasa_wind_speed_ms"])
            data_basis = "nasa_5yr_seasonal_baseline"

        # Apply user what-if scenario deltas safely
        tmax = round(max(-5.0, min(52.0, tmax + temp_delta_c)), 2)
        tmin = round(max(-10.0, min(42.0, tmin + temp_delta_c)), 2)
        tmean = round((tmax + tmin) / 2.0, 2)
        root_m = round(max(0.12, min(0.95, root_m + (moisture_delta_pct / 100.0))), 3)
        surf_m = round(max(0.10, min(0.95, surf_m + (moisture_delta_pct / 100.0))), 3)
        vpd = round(max(0.2, vpd + max(0.0, temp_delta_c * 0.14) - (moisture_delta_pct / 200.0)), 2)
        rain_7d = round(max(0.0, rain_7d_base + rain_delta_mm), 1)
        water_deficit_7d = round(max(0.0, et0_7d_base - rain_7d), 1)

        crop_season_feature = (
            "Zaid (Summer - Sugarcane/Fodder)"
            if season_en == "Zaid"
            else "Rabi (Winter - Wheat/Mustard/Potato)"
        )
        forecast_14d_sim = [
            {
                "temp_max_C": round((r.temp_max_c or tmax) + temp_delta_c, 1),
                "temp_min_C": round((r.temp_min_c or tmin) + temp_delta_c, 1),
            }
            for r in recent_fcst
        ]

        ml_payload = {
            "district": district,
            "month": target_month,
            "soil_texture_class": parcel.get("soil_texture", "Alluvial Loam"),
            "dominant_crop_system": crop_entry["model_system"],
            "crop_season": crop_season_feature,
            "nasa_temp_max_C": tmax,
            "nasa_temp_min_C": tmin,
            "nasa_temp_mean_C": tmean,
            "gdd_wheat_base5": max(0.0, tmean - 5.0),
            "nasa_solar_irradiance_MJ": solar_mj,
            "nasa_rainfall_mm": max(0.0, daily_rain + (rain_delta_mm / 7.0)),
            "nasa_relative_humidity_pct": rh,
            "nasa_wind_speed_ms": wind_ms,
            "nasa_surface_soil_moisture_0_5cm": surf_m,
            "nasa_rootzone_soil_moisture_0_100cm": root_m,
            "nasa_evapotranspiration_flux_MJ": et_flux,
            "vapor_pressure_deficit_vpd_kpa": vpd,
            "sentinel2_ndvi": hm_sum.get("mean_ndvi") if is_current_month else None,
            "sentinel2_bsi": hm_sum.get("mean_bsi") if is_current_month else None,
            "forecast_14d": forecast_14d_sim,
        }

        ml_out = self.predictor.predict(ml_payload)
        ml_out["current_crop"] = crop_entry["model_system"]

        # Crop-specific agronomic stress & season fit calculation
        heat_tol = float(kb_info.get("heat_tolerance_C", 36.0))
        frost_tol = float(kb_info.get("frost_tolerance_C", 2.0))
        water_mm = float(kb_info.get("water_demand_mm", 450.0))
        in_ideal_season = target_month in crop_entry["ideal_months"]

        cwsi = round(max(0.0, min(1.0, 1.0 - root_m)), 3)
        heat_excess = max(0.0, tmax - heat_tol)
        frost_excess = max(0.0, frost_tol - tmin)
        thirst_factor = water_mm / 1000.0

        stress_score = round(
            min(
                100.0,
                max(
                    5.0,
                    cwsi * 36.0 * (0.7 + thirst_factor * 0.45)
                    + min(28.0, heat_excess * 5.5)
                    + min(25.0, frost_excess * 6.0)
                    + min(22.0, water_deficit_7d * 0.45 * (0.6 + thirst_factor * 0.5))
                    + (22.0 if not in_ideal_season else 0.0),
                ),
            ),
            1,
        )

        surf_soil = (soilgrids or {}).get("surface_0_5cm") or {}
        soil_ph = surf_soil.get("ph")
        soil_soc = surf_soil.get("soil_organic_carbon_g_kg")
        soil_sand = surf_soil.get("sand_pct")

        if not in_ideal_season or stress_score >= 60.0:
            suitability = "NOT IDEAL"
            suitability_hi = "अनुकूल नहीं (अधिक जोखिम)"
            suitability_en = "Not Ideal (High Risk)"
        elif stress_score >= 35.0 or (water_mm >= 1200 and root_m < 0.48):
            suitability = "MODERATE RISK"
            suitability_hi = "सावधानी ज़रूरी (मध्यम जोखिम)"
            suitability_en = "Moderate Risk — Manage Carefully"
        else:
            suitability = "SUITABLE"
            suitability_hi = "बढ़िया अनुकूल स्थिति"
            suitability_en = "Suitable Conditions"

        # Plain-language reasons (EN + HI)
        reasons_en = list(ml_out["farmer_explanation_why"])
        reasons_hi = [_why_reason_hi(r) for r in reasons_en]

        if not in_ideal_season:
            reasons_en.insert(
                0,
                f"{crop_entry['en']} is normally grown in {crop_entry['season_en']}, not month {target_month}.",
            )
            reasons_hi.insert(
                0,
                f"{crop_entry['hi']} का मुख्य मौसम {crop_entry['season_hi']} है — इस महीने बुवाई करने पर उपज घट सकती है।",
            )
        if heat_excess > 0:
            reasons_en.append(
                f"Daytime temperature ({tmax:.1f}°C) exceeds {crop_entry['en']}'s safe limit ({heat_tol:.0f}°C)."
            )
            reasons_hi.append(
                f"दिन का तापमान ({tmax:.1f}°C) {crop_entry['hi']} की सुरक्षित सहनशीलता ({heat_tol:.0f}°C) से अधिक है।"
            )
        if frost_excess > 0:
            reasons_en.append(
                f"Night temperature ({tmin:.1f}°C) is near or below {crop_entry['en']}'s cold tolerance ({frost_tol:.0f}°C)."
            )
            reasons_hi.append(
                f"रात का तापमान ({tmin:.1f}°C) {crop_entry['hi']} की ठंड सहनशीलता ({frost_tol:.0f}°C) से नीचे जा रहा है।"
            )
        if water_mm >= 1200 and (root_m < 0.50 or (soil_sand or 0) > 50):
            reasons_en.append(
                f"{crop_entry['en']} needs ~{int(water_mm)} mm water, which strains groundwater in {district}."
            )
            reasons_hi.append(
                f"{crop_entry['hi']} को लगभग {int(water_mm)} मिमी पानी चाहिए, जिससे ट्यूबवेल व भूजल पर भारी दबाव पड़ेगा।"
            )
        if not reasons_en:
            reasons_en.append(
                f"Temperature ({tmax:.1f}°C) and root-zone moisture ({int(root_m * 100)}%) align well with {crop_entry['en']}."
            )
            reasons_hi.append(
                f"वर्तमान तापमान ({tmax:.1f}°C) और जड़ क्षेत्र की नमी ({int(root_m * 100)}%) {crop_entry['hi']} के लिए अनुकूल हैं।"
            )

        # Bare-field vulnerability note
        if crop_entry["id"] == "wheat":
            bare_window_en = "Post-harvest April–June leaves soil bare under >40°C heat; sow 65-day Summer Moong to cover & enrich soil."
            bare_window_hi = "गेहूँ कटने के बाद अप्रैल–जून में खेत खाली और तेज़ धूप (>40°C) में रहता है — इस बीच 65 दिन की मूंग बोकर मिट्टी बचाएँ।"
        elif crop_entry["id"] == "paddy":
            bare_window_en = "Late-October to November harvest transition is ideal for zero-till Mustard or timely Wheat without stubble burning."
            bare_window_hi = "अक्टूबर अंत–नवंबर में धान कटने के बाद पराली जलाए बिना ज़ीरो-टिल सरसों या समय पर गेहूँ बुवाई का सबसे अच्छा मौका है।"
        elif crop_entry["id"] == "sugarcane":
            bare_window_en = "Wide-spaced spring cane rows stay bare for 60–75 days; intercropping Summer Moong adds +55 kg/ha nitrogen and extra cash."
            bare_window_hi = "बसंत गन्ने की दो लाइनों के बीच 60–75 दिन जगह खाली रहती है — इसमें मूंग की सहफसली खेती से +55 किग्रा/हेक्टेयर नाइट्रोजन व अतिरिक्त आमदनी मिलती है।"
        else:
            bare_window_en = "Keep soil covered between seasons with short pulses or fodder mulch to cut evaporation and erosion."
            bare_window_hi = "दो फसलों के बीच खेत को खाली न छोड़ें — कम अवधि की दलहन या चारा बोने से नमी और उपजाऊ मिट्टी बची रहती है।"

        # Successor crop recommendations ("What to plant next after current crop")
        successors, eff_prio = self._recommend_successors(
            crop_entry=crop_entry,
            district=district,
            priority=priority,
            root_m=root_m,
            water_deficit_7d=water_deficit_7d,
            tmax=tmax,
            soil_sand=soil_sand,
            soil_soc=soil_soc,
        )

        # Full 4-strategy comparison from RotationEngine
        rotations_res = self.rotator.recommend(
            parcel=parcel,
            soilgrids_res=soilgrids,
            prediction_res=ml_out,
            priority=eff_prio if priority in ("save_water", "soil_n2", "pest_break", "cash_income") else priority,
        )

        # Active field pressures & concrete farmer action guide for the currently selected crop
        crop_pressures = self._build_crop_pressures_and_actions(
            crop_entry=crop_entry,
            kb_info=kb_info,
            district=district,
            tmax=tmax,
            tmin=tmin,
            rh=rh,
            root_m=root_m,
            water_deficit_7d=water_deficit_7d,
            vpd=vpd,
            soil_ph=soil_ph,
            soil_soc=soil_soc,
            soil_sand=soil_sand,
            in_ideal_season=in_ideal_season,
            eff_prio=eff_prio,
            top_successor=successors[0] if successors else None,
        )

        top_rot = (
            rotations_res["ranked_4_rotations"][1]
            if len(rotations_res.get("ranked_4_rotations", [])) > 1
            else (rotations_res.get("ranked_4_rotations") or [None])[0]
        )
        prio_labels = {
            "save_water": ("Save Water", "पानी बचाओ"),
            "soil_n2": ("Rebuild Soil & N₂", "मिट्टी व नाइट्रोजन सुधार"),
            "pest_break": ("Break Pest & Weed Cycles", "कीट व रोग चक्र तोड़ें"),
            "cash_income": ("Best Cash Income", "अधिकतम आमदनी"),
        }
        pl_en, pl_hi = prio_labels.get(eff_prio, ("Balanced Resilience", "संतुलित सलाह"))
        top_succ_en = successors[0]["name_en"] if successors else crop_entry["en"]
        top_succ_hi = successors[0]["name_hi"] if successors else crop_entry["hi"]
        top_rot_name = top_rot["crop_rotation"] if top_rot else ""

        priority_focus = {
            "requested_priority": priority or "auto",
            "effective_priority": eff_prio,
            "goal_en": pl_en,
            "goal_hi": pl_hi,
            "best_next_crop_en": top_succ_en,
            "best_next_crop_hi": top_succ_hi,
            "best_rotation": top_rot_name,
            "summary_en": (
                f"Optimized for '{pl_en}': Best next crop is {top_succ_en} "
                + (f"({successors[0]['why_en']})" if successors else "")
                + (f" Best multi-season cycle: {top_rot_name}." if top_rot_name else "")
            ),
            "summary_hi": (
                f"'{pl_hi}' लक्ष्य के आधार पर सबसे अच्छा अगला विकल्प '{top_succ_hi}' है "
                + (f"— {successors[0]['why_hi']}" if successors else "")
                + (f" (सुझाया गया फसल चक्र: {top_rot_name})" if top_rot_name else "")
            ),
        }

        return {
            "zone_id": zone_id,
            "area": parcel.get("area") or parcel.get("farmer_name"),
            "city": district,
            "soil_texture": parcel.get("soil_texture"),
            "selected_crop": {
                "id": crop_entry["id"],
                "en": crop_entry["en"],
                "hi": crop_entry["hi"],
                "season_en": crop_entry["season_en"],
                "season_hi": crop_entry["season_hi"],
                "water_demand_mm": int(water_mm),
                "nitrogen_balance_kg_ha": kb_info.get("nitrogen_balance_kg_ha", -80),
                "heat_tolerance_C": heat_tol,
                "frost_tolerance_C": frost_tol,
                "market_liquidity": kb_info.get("market_liquidity", "Local Mandi"),
                "pest_risk_on_repeat": kb_info.get("pest_risk_on_repeat", "Moderate"),
            },
            "evaluation_context": {
                "month": target_month,
                "season_en": season_en,
                "season_hi": season_hi,
                "data_basis": data_basis,
                "scenario_applied": bool(temp_delta_c or moisture_delta_pct or rain_delta_mm),
                "temp_delta_c": temp_delta_c,
                "moisture_delta_pct": moisture_delta_pct,
                "rain_delta_mm": rain_delta_mm,
            },
            "weather_snapshot": {
                "date": latest_row.date if latest_row else today_iso,
                "temp_max_C": tmax,
                "temp_min_C": tmin,
                "temp_mean_C": tmean,
                "humidity_pct": round(rh, 1),
                "rootzone_moisture_pct": round(root_m * 100.0, 1),
                "cwsi": cwsi,
                "vpd_kpa": vpd,
                "rain_7d_mm": rain_7d,
                "et0_7d_mm": round(et0_7d_base, 1),
                "water_deficit_7d_mm": water_deficit_7d,
                "ndvi_live": ml_out["ndvi_5yr_anomaly"]["live_ndvi"],
                "ndvi_baseline": ml_out["ndvi_5yr_anomaly"]["baseline_5yr_ndvi"],
                "soil_ph": soil_ph,
                "soil_soc_g_kg": soil_soc,
                "soil_sand_pct": soil_sand,
            },
            "condition_assessment": {
                "suitability": suitability,
                "suitability_en": suitability_en,
                "suitability_hi": suitability_hi,
                "stress_score_0_100": stress_score,
                "in_ideal_season": in_ideal_season,
                "rf_predicted_driver": ml_out["stress_diagnosis"]["predicted_driver"],
                "rf_predicted_driver_hi": _DRIVER_HI.get(
                    ml_out["stress_diagnosis"]["predicted_driver"],
                    ml_out["stress_diagnosis"]["predicted_driver"],
                ),
                "rf_confidence_pct": ml_out["stress_diagnosis"]["confidence_pct"],
                "certainty_band": ml_out["stress_diagnosis"]["certainty_band"],
                "model_used": ml_out["stress_diagnosis"]["model_used"],
                "alerts": ml_out["alerts_and_flags"],
                "climate_shift_delta": ml_out["climate_shift_delta"],
                "reasons_en": reasons_en,
                "reasons_hi": reasons_hi,
                "bare_field_window_en": bare_window_en,
                "bare_field_window_hi": bare_window_hi,
            },
            "successor_crops": successors,
            "priority_focus": priority_focus,
            "crop_pressures_and_actions": crop_pressures,
            "rotation_comparison": rotations_res,
            "ground_truth_reminder": {
                "en": "NASA satellites measure regional weather (~50 km) and 10m canopy greenness, not exact borewell depth or NPK levels. Verify local mandi rates and Krishi Vigyan Kendra (KVK) guidance before changing full acreage.",
                "hi": "नासा उपग्रह क्षेत्रीय मौसम (~50 किमी) और 10 मीटर हरियाली बताते हैं, लेकिन बोरवेल की गहराई या मिट्टी की NPK मात्रा नहीं। पूरी खेती बदलने से पहले मंडी भाव और कृषि विज्ञान केंद्र (KVK) की सलाह ज़रूर लें।",
            },
        }

    def _build_crop_pressures_and_actions(
        self,
        crop_entry: dict[str, Any],
        kb_info: dict[str, Any],
        district: str,
        tmax: float,
        tmin: float,
        rh: float,
        root_m: float,
        water_deficit_7d: float,
        vpd: float,
        soil_ph: float | None,
        soil_soc: float | None,
        soil_sand: float | None,
        in_ideal_season: bool,
        eff_prio: str,
        top_successor: dict[str, Any] | None,
    ) -> dict[str, Any]:
        heat_tol = float(kb_info.get("heat_tolerance_C", 36.0))
        frost_tol = float(kb_info.get("frost_tolerance_C", 2.0))
        water_mm = float(kb_info.get("water_demand_mm", 450.0))
        pest_note = str(kb_info.get("pest_risk_on_repeat", "Moderate pest carryover"))

        pressures: list[dict[str, Any]] = []

        # 1. Thermal pressure (Heat / Frost)
        if tmax >= heat_tol:
            pressures.append(
                {
                    "id": "thermal",
                    "level": "high",
                    "metric": f"{tmax:.1f}°C",
                    "title_en": "High Heat Pressure",
                    "title_hi": "तेज़ गर्मी / लू का दबाव",
                    "detail_en": f"Daytime temperature ({tmax:.1f}°C) is above {crop_entry['en']}'s comfortable limit ({heat_tol:.0f}°C), risking flower/grain stress.",
                    "detail_hi": f"दिन का तापमान ({tmax:.1f}°C) {crop_entry['hi']} की सुरक्षित सीमा ({heat_tol:.0f}°C) से ऊपर है — दाने या बढ़वार पर असर पड़ सकता है।",
                    "action_en": "Apply light evening irrigation or straw mulching to cool the canopy and avoid midday spraying.",
                    "action_hi": "शाम के समय हल्की सिंचाई करें, खेत में पलवार/मल्चिंग रखें और दोपहर की धूप में छिड़काव न करें।",
                }
            )
        elif tmin <= frost_tol + 2.0:
            pressures.append(
                {
                    "id": "thermal",
                    "level": "high" if tmin <= frost_tol else "moderate",
                    "metric": f"{tmin:.1f}°C",
                    "title_en": "Cold / Frost Pressure",
                    "title_hi": "ठंड / पाले का दबाव",
                    "detail_en": f"Night temperatures ({tmin:.1f}°C) are close to {crop_entry['en']}'s cold threshold ({frost_tol:.0f}°C).",
                    "detail_hi": f"रात का तापमान ({tmin:.1f}°C) {crop_entry['hi']} की ठंड सहने की सीमा ({frost_tol:.0f}°C) के करीब है।",
                    "action_en": "Give very light irrigation before cold nights so soil holds warmth and protects roots.",
                    "action_hi": "पाला पड़ने की आशंका वाली रात से पहले खेत में बहुत हल्की सिंचाई करें ताकि मिट्टी की गर्माहट बनी रहे।",
                }
            )
        else:
            pressures.append(
                {
                    "id": "thermal",
                    "level": "low",
                    "metric": f"{tmax:.1f}°C / {tmin:.1f}°C",
                    "title_en": "Temperature Comfortable",
                    "title_hi": "तापमान अनुकूल है",
                    "detail_en": f"Temperatures stay inside the safe growing window for {crop_entry['en']} in {district}.",
                    "detail_hi": f"{district} में वर्तमान तापमान {crop_entry['hi']} की बढ़वार के लिए सुरक्षित सीमा में है।",
                    "action_en": "Continue normal field schedule; monitor afternoon heat if temperatures climb above 35°C.",
                    "action_hi": "सामान्य खेती कार्यक्रम जारी रखें; तापमान 35°C से ऊपर जाने पर नमी पर नज़र रखें।",
                }
            )

        # 2. Water / Drought pressure
        moist_pct = round(root_m * 100.0, 1)
        if root_m < 0.42 or water_deficit_7d >= 20.0 or vpd >= 2.2:
            pressures.append(
                {
                    "id": "water",
                    "level": "high",
                    "metric": f"{moist_pct}% · {water_deficit_7d}mm",
                    "title_en": "High Moisture & Thirst Stress",
                    "title_hi": "पानी की कमी और नमी का दबाव",
                    "detail_en": f"Root-zone moisture ({moist_pct}%) is dropping while 7-day evaporation exceeds rainfall by {water_deficit_7d} mm.",
                    "detail_hi": f"जड़ों (0-100 सेमी) में नमी {moist_pct}% पर है और 7 दिनों में बारिश के मुकाबले {water_deficit_7d} मिमी ज्यादा पानी उड़ रहा है।",
                    "action_en": "Irrigate in early morning/evening (alternate furrow or sprinkler where available) rather than deep flooding.",
                    "action_hi": "सुबह या शाम को हल्की सिंचाई करें; क्यारी/कूड़ विधि अपनाएँ ताकि भूजल और डीज़ल-बिजली दोनों बचें।",
                }
            )
        elif water_mm >= 1200 and root_m < 0.52:
            pressures.append(
                {
                    "id": "water",
                    "level": "moderate",
                    "metric": f"{moist_pct}% · {int(water_mm)}mm",
                    "title_en": "Heavy Groundwater Demand",
                    "title_hi": "अधिक पानी खपत का दबाव",
                    "detail_en": f"{crop_entry['en']} needs ~{int(water_mm)} mm total water, increasing tubewell pumping costs.",
                    "detail_hi": f"{crop_entry['hi']} को पूरे सीज़न में ~{int(water_mm)} मिमी पानी चाहिए, जिससे ट्यूबवेल खर्च बढ़ता है।",
                    "action_en": "Mulch between crop rows to cut soil evaporation by 20–30% and check soil moisture at 15 cm depth before pumping.",
                    "action_hi": "लाइनों के बीच सूखी पत्तियों/भूसे से मल्चिंग करें और 6 इंच गहराई की मिट्टी छूकर ही अगली सिंचाई चलाएँ।",
                }
            )
        else:
            pressures.append(
                {
                    "id": "water",
                    "level": "low",
                    "metric": f"{moist_pct}%",
                    "title_en": "Root Moisture Balanced",
                    "title_hi": "जड़ों की नमी संतुलित है",
                    "detail_en": f"Deep soil moisture ({moist_pct}%) is supporting {crop_entry['en']} without immediate drought stress.",
                    "detail_hi": f"जड़ क्षेत्र की नमी ({moist_pct}%) अभी {crop_entry['hi']} के लिए पर्याप्त है।",
                    "action_en": "Hold off on unnecessary irrigation for 3–4 days to protect roots from waterlogging and save pumping cost.",
                    "action_hi": "अभी 3–4 दिन सिंचाई रोकें — इससे अनावश्यक पानी व बिजली बचेगी और जड़ों को हवा मिलेगी।",
                }
            )

        # 3. Pest, Disease & Humidity pressure
        crop_specific_pest = {
            "sugarcane": ("Red Rot & Early Shoot Borer", "लाल सड़न (Red Rot) व अगोला बेधक कीट"),
            "wheat": ("Phalaris minor (Mandusi) & Yellow Rust", "मंडूसी खरपतवार व पीला रतुआ"),
            "paddy": ("Brown Planthopper & Leaf Blight", "भूरा फुदका (BPH) व झुलसा रोग"),
            "mustard": ("Aphids (Mahoo) & White Rust", "माहू (चेपा) कीट व सफेद रतुआ"),
            "maize": ("Fall Armyworm & Stalk Rot", "फॉल आर्मीवर्म व तना सड़न"),
            "potato": ("Late Blight & Aphids", "पछेती झुलसा (Late Blight) व माहू"),
            "moong": ("Yellow Mosaic Virus & Whitefly", "पीला मोज़ेक रोग व सफेद मक्खी"),
            "berseem": ("Stem Rot (if waterlogged)", "तना गलन (जलभराव होने पर)"),
            "vegetables": ("Fruit Borer & Sucking Pests", "फल छेदक व रस चूसक कीट"),
        }
        p_en, p_hi = crop_specific_pest.get(crop_entry["id"], ("Seasonal Pests", "मौसमी कीट व रोग"))
        if rh >= 74.0 or "high" in pest_note.lower():
            pressures.append(
                {
                    "id": "pest",
                    "level": "high" if rh >= 78.0 and "high" in pest_note.lower() else "moderate",
                    "metric": f"{round(rh)}% RH",
                    "title_en": f"Watch for {p_en}",
                    "title_hi": f"{p_hi} का खतरा",
                    "detail_en": f"Humidity ({round(rh)}%) and repeat cropping raise risk of {p_en}.",
                    "detail_hi": f"हवा की नमी ({round(rh)}%) और एक जैसी फसल दोहराने से {p_hi} फैलने का दबाव बढ़ सकता है।",
                    "action_en": f"Inspect lower leaves twice a week, keep bunds weed-free, and rotate to a different crop family next season.",
                    "action_hi": f"हफ्ते में दो बार निचली पत्तियाँ व खेत की मेड़ जांचें, जलभराव न होने दें और अगली बार अलग कुल की फसल लें।",
                }
            )
        else:
            pressures.append(
                {
                    "id": "pest",
                    "level": "low",
                    "metric": f"{round(rh)}% RH",
                    "title_en": "Moderate Pest Pressure",
                    "title_hi": "कीट व रोग का दबाव सामान्य",
                    "detail_en": f"Current dry-moderate air ({round(rh)}% RH) lowers fungal spread, though {p_en} still needs weekly scouting.",
                    "detail_hi": f"मौजूदा हवा ({round(rh)}% नमी) में फफूंद का खतरा कम है, फिर भी {p_hi} की साप्ताहिक निगरानी रखें।",
                    "action_en": "Use sticky/pheromone traps or neem-oil preventive spray if early symptoms appear.",
                    "action_hi": "शुरुआती लक्षण दिखने पर पीले स्टिकी ट्रैप या नीम आधारित जैविक छिड़काव का उपयोग करें।",
                }
            )

        # 4. Soil & Nutrient pressure
        if (soil_soc is not None and soil_soc < 10.5) or (soil_ph is not None and (soil_ph > 7.8 or soil_ph < 6.0)) or (soil_sand is not None and soil_sand > 52):
            pressures.append(
                {
                    "id": "soil",
                    "level": "moderate",
                    "metric": f"pH {soil_ph:.1f}" if soil_ph else f"{soil_sand:.0f}% sand" if soil_sand else "Soil",
                    "title_en": "Soil Carbon / Retention Pressure",
                    "title_hi": "मिट्टी की उर्वरता व नमी क्षमता का दबाव",
                    "detail_en": "Lower organic carbon or sandy texture reduces nutrient and water retention in root zones.",
                    "detail_hi": "मिट्टी में जैविक कार्बन कम होने या बलुई बनावट से खाद और पानी जल्दी नीचे रिस जाता है।",
                    "action_en": "Split urea into 2–3 smaller doses, add compost/FYM, and include a pulse/legume crop in your next cycle.",
                    "action_hi": "यूरिया एक साथ न डालकर 2–3 किस्तों में दें, गोबर की सड़ी खाद मिलाएँ और अगले चक्र में दलहन फसल लें।",
                }
            )
        else:
            pressures.append(
                {
                    "id": "soil",
                    "level": "low",
                    "metric": f"pH {soil_ph:.1f}" if soil_ph else "Balanced",
                    "title_en": "Soil Texture & pH Supportive",
                    "title_hi": "मिट्टी का pH और बनावट अनुकूल",
                    "detail_en": "Local alluvial soil supports balanced root uptake when paired with Soil Health Card dosing.",
                    "detail_hi": "यहाँ की जलोढ़ मिट्टी फसल की जड़ों के लिए अच्छी है; सॉइल हेल्थ कार्ड के अनुसार संतुलित खाद दें।",
                    "action_en": "Retain crop residue instead of burning to build topsoil organic carbon over seasons.",
                    "action_hi": "पराली या फसल अवशेष जलाने के बजाय खेत में मिलाएँ ताकि मिट्टी की ताकत बनी रहे।",
                }
            )

        # Sort so highest pressure appears first
        sev_order = {"high": 0, "moderate": 1, "low": 2}
        pressures.sort(key=lambda p: sev_order.get(p["level"], 2))
        dominant = pressures[0]

        # Build 4 clear crop- + priority-specific actions
        actions_now: list[dict[str, str]] = [
            {
                "en": dominant["action_en"],
                "hi": dominant["action_hi"],
                "tag_en": "Top Priority Now",
                "tag_hi": "सबसे ज़रूरी कदम",
            },
            {
                "en": pressures[1]["action_en"],
                "hi": pressures[1]["action_hi"],
                "tag_en": "Field Care",
                "tag_hi": "खेत की देखभाल",
            },
        ]

        if not in_ideal_season:
            actions_now.append(
                {
                    "en": f"{crop_entry['en']} is outside its primary season ({crop_entry['season_en']}); if already planted, protect with mulch and avoid heavy late nitrogen.",
                    "hi": f"{crop_entry['hi']} अपने मुख्य मौसम ({crop_entry['season_hi']}) से बाहर है; यदि फसल खड़ी है तो मल्चिंग करें और देर से ज़्यादा यूरिया न डालें।",
                    "tag_en": "Season Watch",
                    "tag_hi": "मौसम सावधानी",
                }
            )
        else:
            actions_now.append(
                {
                    "en": f"Scout {crop_entry['en']} for {p_en} and avoid repeating the same crop family next season.",
                    "hi": f"{crop_entry['hi']} में {p_hi} की समय-समय पर जाँच करें और लगातार एक ही फसल न दोहराएँ।",
                    "tag_en": "Crop Protection",
                    "tag_hi": "फसल सुरक्षा",
                }
            )

        if top_successor:
            prio_action_map = {
                "save_water": (
                    f"To save water next season, prepare for low-water {top_successor['name_en']} (~{top_successor['water_demand_mm']} mm).",
                    f"पानी बचाने के लिए अगली बुवाई में कम सिंचाई वाली '{top_successor['name_hi']}' (~{top_successor['water_demand_mm']} मिमी) की तैयारी रखें।",
                ),
                "soil_n2": (
                    f"To rebuild soil fertility, plan nitrogen-fixing {top_successor['name_en']} after {crop_entry['en']}.",
                    f"मिट्टी व नाइट्रोजन सुधारने के लिए {crop_entry['hi']} के बाद '{top_successor['name_hi']}' बोने की तैयारी करें।",
                ),
                "pest_break": (
                    f"To break {crop_entry['en']} pest/weed carryover, shift next season to {top_successor['name_en']}.",
                    f"कीट व खरपतवार चक्र तोड़ने के लिए अगली बार '{top_successor['name_hi']}' अपनाने की योजना बनाएं।",
                ),
                "cash_income": (
                    f"For higher market income, align harvest timing to sow high-demand {top_successor['name_en']} next.",
                    f"बेहतर आमदनी के लिए कटाई समय पर पूरी कर अगली मंडी-मांग वाली '{top_successor['name_hi']}' की तैयारी करें।",
                ),
            }
            pa_en, pa_hi = prio_action_map.get(
                eff_prio,
                (
                    f"Plan next season transition to {top_successor['name_en']}.",
                    f"अगले सीज़न में '{top_successor['name_hi']}' की तैयारी रखें।",
                ),
            )
            actions_now.append(
                {
                    "en": pa_en,
                    "hi": pa_hi,
                    "tag_en": "Next Crop Plan",
                    "tag_hi": "अगली फसल तैयारी",
                }
            )

        return {
            "dominant_pressure_level": dominant["level"],
            "dominant_pressure_en": dominant["title_en"],
            "dominant_pressure_hi": dominant["title_hi"],
            "pressures": pressures,
            "immediate_actions": actions_now,
        }

    def _recommend_successors(
        self,
        crop_entry: dict[str, Any],
        district: str,
        priority: str | None,
        root_m: float,
        water_deficit_7d: float,
        tmax: float,
        soil_sand: float | None,
        soil_soc: float | None,
    ) -> tuple[list[dict[str, Any]], str]:
        candidate_ids = _NEXT_CROP_RULES.get(crop_entry["id"], ["mustard", "moong", "maize", "wheat"])
        crops_kb = self.kb.get("crops", {})

        # Auto-infer effective priority if not explicitly set
        eff_prio = priority
        if eff_prio not in ("save_water", "soil_n2", "pest_break", "cash_income"):
            if root_m < 0.45 or water_deficit_7d > 15 or (soil_sand or 0) > 50 or tmax >= 35:
                eff_prio = "save_water"
            elif soil_soc is not None and soil_soc < 10.5:
                eff_prio = "soil_n2"
            else:
                eff_prio = "pest_break"

        cash_tier = {
            "vegetables": 6.2,
            "potato": 5.9,
            "sugarcane": 5.6,
            "mustard": 4.7,
            "wheat": 4.2,
            "maize": 3.8,
            "moong": 3.5,
            "paddy": 3.4,
            "berseem": 2.8,
        }
        pest_break_tier = {
            "mustard": 5.6,
            "moong": 5.3,
            "vegetables": 4.9,
            "potato": 4.7,
            "berseem": 4.4,
            "maize": 3.7,
            "wheat": 3.4,
            "sugarcane": 3.0,
            "paddy": 2.9,
        }

        scored: list[tuple[float, dict[str, Any]]] = []
        for cid in candidate_ids:
            cand = next((c for c in CROP_CATALOG if c["id"] == cid), None)
            if not cand or cand["id"] == crop_entry["id"]:
                continue
            kb_c = cand.get("custom_kb") or crops_kb.get(cand["kb_key"], {})
            water_mm = float(kb_c.get("water_demand_mm", 400))
            n_bal = float(kb_c.get("nitrogen_balance_kg_ha", -80))
            heat_tol = float(kb_c.get("heat_tolerance_C", 35.0))
            same_family = cand["family"] == crop_entry["family"]

            water_score = max(0.5, (1950.0 - water_mm) / 300.0)
            n_score = 6.2 if n_bal >= 65 else (5.6 if n_bal > 0 else (2.8 if n_bal >= -75 else 1.2))
            pest_score = 1.0 if same_family else pest_break_tier.get(cid, 4.5)
            cash_score = cash_tier.get(cid, 3.6)

            if eff_prio == "save_water":
                total = water_score * 3.8 + pest_score * 0.7 + n_score * 0.5
            elif eff_prio == "soil_n2":
                total = n_score * 3.8 + pest_score * 0.9 + water_score * 0.6
            elif eff_prio == "pest_break":
                total = pest_score * 3.8 + n_score * 0.8 + water_score * 0.6
            else:  # cash_income
                total = cash_score * 4.0 + pest_score * 0.7

            if heat_tol >= 38.0 and tmax >= 35.0 and eff_prio == "save_water":
                total += 0.9

            benefits_en: list[str] = []
            benefits_hi: list[str] = []
            if water_mm <= 380:
                benefits_en.append(f"Low water need (~{int(water_mm)} mm) saves groundwater & diesel/electricity.")
                benefits_hi.append(f"कम पानी की मांग (~{int(water_mm)} मिमी) — ट्यूबवेल व बिजली/डीज़ल बचाती है।")
            if n_bal > 0:
                benefits_en.append(f"Fixes +{int(n_bal)} kg/ha natural nitrogen in soil, reducing urea need.")
                benefits_hi.append(f"मिट्टी में +{int(n_bal)} किग्रा/हेक्टेयर प्राकृतिक नाइट्रोजन बढ़ाती है (यूरिया कम लगेगा)।")
            if not same_family:
                benefits_en.append(f"Different plant family breaks {crop_entry['en']} pest & weed carryover.")
                benefits_hi.append(f"अलग फसल कुल होने से {crop_entry['hi']} के कीट और खरपतवार का चक्र टूटता है।")
            if cid in ("vegetables", "potato", "sugarcane", "mustard"):
                benefits_en.append(f"Strong cash market liquidity ({kb_c.get('market_liquidity', 'Local Mandi')}).")
                benefits_hi.append(f"मंडी में अच्छी नकदी व मांग ({kb_c.get('market_liquidity', 'स्थानीय मंडी')})।")
            if heat_tol >= 38.0:
                benefits_en.append(f"High heat tolerance (up to {int(heat_tol)}°C).")
                benefits_hi.append(f"तेज़ गर्मी ({int(heat_tol)}°C तक) सहने की मजबूत क्षमता।")

            if eff_prio == "cash_income":
                why_en = f"Top income pick after {crop_entry['en']} in {district}: {kb_c.get('market_liquidity', 'High mandi demand')}."
                why_hi = f"{district} में {crop_entry['hi']} के बाद कमाई के हिसाब से बेहतरीन विकल्प: {kb_c.get('market_liquidity', 'अच्छी मंडी मांग')}।"
            elif eff_prio == "soil_n2":
                why_en = (
                    f"Restores +{int(n_bal)} kg/ha nitrogen & soil organic matter after {crop_entry['en']}."
                    if n_bal > 0
                    else f"Light nutrient footprint ({int(n_bal)} kg/ha N) and breaks {crop_entry['en']} depletion."
                )
                why_hi = (
                    f"{crop_entry['hi']} के बाद मिट्टी में +{int(n_bal)} किग्रा/हेक्टेयर प्राकृतिक नाइट्रोजन व ताकत लौटाती है।"
                    if n_bal > 0
                    else f"{crop_entry['hi']} के बाद मिट्टी पर हल्का दबाव और जड़ों की सेहत सुधारती है।"
                )
            elif eff_prio == "pest_break":
                why_en = f"Different botanical family interrupts {crop_entry['en']} pests and weeds in {district}."
                why_hi = f"अलग फसल कुल होने से {district} में {crop_entry['hi']} के कीट और खरपतवार का चक्र तोड़ती है।"
            else:
                why_en = f"Water-smart next crop after {crop_entry['en']} (~{int(water_mm)} mm total seasonal need)."
                why_hi = f"{crop_entry['hi']} के बाद कम पानी (~{int(water_mm)} मिमी) में तैयार होने वाली सुरक्षित फसल।"

            scored.append(
                (
                    total,
                    {
                        "crop_id": cand["id"],
                        "name_en": cand["en"],
                        "name_hi": cand["hi"],
                        "next_season_en": cand["season_en"],
                        "next_season_hi": cand["season_hi"],
                        "fit_score_100": min(98, max(62, int(round(52 + total * 1.8)))),
                        "water_demand_mm": int(water_mm),
                        "nitrogen_balance_kg_ha": int(n_bal),
                        "fixes_nitrogen": n_bal > 0,
                        "breaks_pest_cycle": not same_family,
                        "heat_tolerance_C": heat_tol,
                        "market_liquidity": kb_c.get("market_liquidity", "Local Mandi"),
                        "why_en": why_en,
                        "why_hi": why_hi,
                        "benefits_en": benefits_en,
                        "benefits_hi": benefits_hi,
                    },
                )
            )

        scored.sort(key=lambda x: x[0], reverse=True)
        return [item for _, item in scored[:4]], eff_prio

    def answer_chat(
        self,
        message: str,
        zone_id: str,
        crop: str | None = None,
        month: int | None = None,
        priority: str | None = None,
        lang: str = "en",
        history: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        """Answer any farmer question grounded in live SQLite, trained RF/DT model & Rotation Engine."""
        clean_msg = message.strip()
        is_hi = lang == "hi" or bool(re.search(r"[\u0900-\u097F]", clean_msg))
        eval_res = self.evaluate_crop_and_rotations(
            zone_id=zone_id,
            crop=crop,
            month=month,
            priority=priority,
        )

        # Build compact grounded facts for LLM or deterministic response
        w = eval_res["weather_snapshot"]
        cond = eval_res["condition_assessment"]
        sel_crop = eval_res["selected_crop"]
        succ = eval_res["successor_crops"]
        rots = eval_res["rotation_comparison"]["ranked_4_rotations"]

        facts = {
            "area": eval_res["area"],
            "city": eval_res["city"],
            "soil_texture": eval_res["soil_texture"],
            "crop_en": sel_crop["en"],
            "crop_hi": sel_crop["hi"],
            "suitability": cond["suitability"],
            "stress_score": cond["stress_score_0_100"],
            "stress_driver": cond["rf_predicted_driver"],
            "rf_conf_pct": cond["rf_confidence_pct"],
            "temp_max_C": w["temp_max_C"],
            "temp_min_C": w["temp_min_C"],
            "root_moisture_pct": w["rootzone_moisture_pct"],
            "rain_7d_mm": w["rain_7d_mm"],
            "water_deficit_7d_mm": w["water_deficit_7d_mm"],
            "ndvi": w["ndvi_live"],
            "soil_ph": w["soil_ph"],
            "soil_soc": w["soil_soc_g_kg"],
            "top_successors": [
                {"en": s["name_en"], "hi": s["name_hi"], "season": s["next_season_en"], "water_mm": s["water_demand_mm"], "n2": s["nitrogen_balance_kg_ha"]}
                for s in succ[:3]
            ],
            "top_rotation": rots[1]["crop_rotation"] if len(rots) > 1 else rots[0]["crop_rotation"],
            "reasons_en": cond["reasons_en"][:2],
        }

        llm_reply = self._try_llm_chat(clean_msg, facts, is_hi, history or [])
        if llm_reply:
            return {
                "reply": llm_reply,
                "lang": "hi" if is_hi else "en",
                "mode": "llm_grounded",
                "zone_id": zone_id,
                "crop": sel_crop["en"],
                "suggested_followups": self._suggested_followups(is_hi),
            }

        det_reply = self._deterministic_chat_reply(clean_msg, eval_res, is_hi)
        return {
            "reply": det_reply,
            "lang": "hi" if is_hi else "en",
            "mode": "agronomic_engine",
            "zone_id": zone_id,
            "crop": sel_crop["en"],
            "suggested_followups": self._suggested_followups(is_hi),
        }

    @staticmethod
    def _suggested_followups(is_hi: bool) -> list[str]:
        if is_hi:
            return [
                "मेरी फसल की स्थिति कैसी है?",
                "इसके बाद अगली फसल क्या लगाएं?",
                "क्या अभी सिंचाई करनी चाहिए?",
                "मिट्टी और खाद के लिए सलाह दें",
            ]
        return [
            "How is my current crop doing?",
            "What should I plant next season?",
            "Do I need to irrigate right now?",
            "Compare best crop rotations",
        ]

    @staticmethod
    def _try_llm_chat(
        question: str,
        facts: dict[str, Any],
        is_hi: bool,
        history: list[dict[str, str]],
    ) -> str | None:
        if not settings.gemini_api_key:
            return None
        model = settings.gemini_model.strip()
        if not _SAFE_MODEL_RE.match(model):
            return None

        lang_rule = "Reply in simple, warm Hindi (Devanagari) a North Indian farmer easily understands." if is_hi else "Reply in clear, simple, farmer-friendly English."
        recent_hist = "\n".join(
            f"{m.get('role', 'user')}: {str(m.get('text', ''))[:240]}"
            for m in history[-4:]
            if m.get("text")
        )
        prompt = (
            "You are Kisan Sahayak, an expert Indian agricultural & NASA Earth-data advisor for Western Uttar Pradesh.\n"
            f"{lang_rule}\n"
            "Rules:\n"
            "1. Use ONLY the numbers and facts in FIELD_FACTS below. Never invent numbers.\n"
            "2. Keep your answer crisp (3-5 short sentences or bullet points), practical, and supportive.\n"
            "3. Remind the farmer to verify mandi rates / KVK advice before major acreage shifts when discussing crop changes.\n"
            f"FIELD_FACTS: {json.dumps(facts, ensure_ascii=False)}\n"
            f"RECENT_CHAT:\n{recent_hist}\n"
            f"FARMER_QUESTION: {question}"
        )
        try:
            endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            gen_config: dict[str, Any] = {"temperature": 0.25, "maxOutputTokens": 420}
            if "2.5" in model:
                gen_config["thinkingConfig"] = {"thinkingBudget": 0}
            resp = requests.post(
                endpoint,
                headers={"x-goog-api-key": settings.gemini_api_key, "Content-Type": "application/json"},
                json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": gen_config},
                timeout=min(12, settings.gemini_timeout_s),
            )
            resp.raise_for_status()
            cands = resp.json().get("candidates") or []
            parts = ((cands[0].get("content") or {}).get("parts")) or [] if cands else []
            text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
            return text or None
        except Exception:
            return None

    @staticmethod
    def _deterministic_chat_reply(question: str, ev: dict[str, Any], is_hi: bool) -> str:
        q = question.lower()
        w = ev["weather_snapshot"]
        cond = ev["condition_assessment"]
        crop = ev["selected_crop"]
        succ = ev["successor_crops"]
        rots = ev["rotation_comparison"]["ranked_4_rotations"]
        area = ev["area"]
        city = ev["city"]

        # 1. Next crop / successor / rotation questions
        if any(k in q for k in ["next", "successor", "after", "rotate", "rotation", "अगली", "बाद", "चक्र", "क्या बो", "क्या लगा"]):
            top3 = succ[:3]
            if is_hi:
                lines = [
                    f"{area} ({city}) में {crop['hi']} के बाद अगली फसल के सबसे अच्छे विकल्प:"
                ]
                for i, s in enumerate(top3, start=1):
                    n_note = f"+{s['nitrogen_balance_kg_ha']} किग्रा नाइट्रोजन" if s["fixes_nitrogen"] else f"{s['water_demand_mm']} मिमी पानी"
                    lines.append(f"{i}. {s['name_hi']} ({s['next_season_hi']}) — {n_note}। {s['why_hi']}")
                if len(rots) > 1:
                    lines.append(f"लंबा फसल चक्र सुझाव: {rots[1]['crop_rotation']}।")
                lines.append("बदलाव से पहले स्थानीय मंडी भाव और कृषि विज्ञान केंद्र (KVK) से सलाह ज़रूर लें।")
                return "\n".join(lines)

            lines = [
                f"Best next-season crops after {crop['en']} in {area}, {city}:"
            ]
            for i, s in enumerate(top3, start=1):
                lines.append(
                    f"{i}. {s['name_en']} ({s['next_season_en']}) — ~{s['water_demand_mm']} mm water"
                    + (f", restores +{s['nitrogen_balance_kg_ha']} kg/ha N₂." if s["fixes_nitrogen"] else ".")
                    + f" {s['why_en']}"
                )
            if len(rots) > 1:
                lines.append(f"Recommended multi-season cycle: {rots[1]['crop_rotation']}.")
            lines.append("Always check local mandi prices and KVK advice before shifting full acreage.")
            return "\n".join(lines)

        # 2. Irrigation / water / moisture / rain questions
        if any(k in q for k in ["water", "irrigat", "moisture", "rain", "dry", "drought", "पानी", "सिंच", "नमी", "बारिश", "सूखा"]):
            moist = w["rootzone_moisture_pct"]
            rain = w["rain_7d_mm"]
            deficit = w["water_deficit_7d_mm"]
            if is_hi:
                action = (
                    "जड़ क्षेत्र में नमी कम है — हल्की सिंचाई की योजना बनाएं।"
                    if moist < 44 or deficit >= 18
                    else "अभी जड़ों में नमी ठीक है — अनावश्यक ट्यूबवेल सिंचाई से बचें और 3-4 दिन बाद फिर जांचें।"
                )
                return (
                    f"{area} ({city}) में जड़ क्षेत्र (0-100 सेमी) की नमी {moist}% है। "
                    f"आने वाले 7 दिनों में अनुमानित बारिश {rain} मिमी और पानी की कमी {deficit} मिमी है। "
                    f"{action}"
                )
            action = (
                "Root-zone moisture is low — plan light supplemental irrigation."
                if moist < 44 or deficit >= 18
                else "Root-zone moisture is adequate — hold off on pumping and re-check in 3–4 days."
            )
            return (
                f"In {area}, {city}, root-zone soil moisture (0–100 cm) is {moist}%. "
                f"7-day rain outlook is {rain} mm with a {deficit} mm net water deficit. {action}"
            )

        # 3. Temperature / heat / frost / weather
        if any(k in q for k in ["temp", "heat", "hot", "frost", "cold", "weather", "तापमान", "गर्मी", "ठंड", "पाला", "मौसम"]):
            if is_hi:
                risk_note = (
                    "गर्मी का दबाव सक्रिय है — शाम के समय हल्की सिंचाई व मल्चिंग मददगार होगी।"
                    if w["temp_max_C"] >= 35
                    else ("रात में ठंड/पाले का ध्यान रखें।" if w["temp_min_C"] <= 5 else "तापमान फसल के लिए सामान्य सीमा में है।")
                )
                return (
                    f"{area} ({city}) का ताज़ा मौसम ({w['date']}): अधिकतम {w['temp_max_C']}°C, "
                    f"न्यूनतम {w['temp_min_C']}°C, नमी {w['humidity_pct']}% और 7 दिन बारिश {w['rain_7d_mm']} मिमी। "
                    f"{risk_note}"
                )
            risk_note = (
                "Heat stress threshold (>=35°C) is active — evening light irrigation and mulching help."
                if w["temp_max_C"] >= 35
                else ("Monitor sensitive crops for cold/frost." if w["temp_min_C"] <= 5 else "Temperatures are within normal seasonal range.")
            )
            return (
                f"Latest weather for {area}, {city} ({w['date']}): Max {w['temp_max_C']}°C, Min {w['temp_min_C']}°C, "
                f"Humidity {w['humidity_pct']}%, 7-day rain {w['rain_7d_mm']} mm. {risk_note}"
            )

        # 4. Soil / pH / fertilizer / nitrogen / organic matter
        if any(k in q for k in ["soil", "ph", "fertilizer", "urea", "nitrogen", "organic", "मिट्टी", "खाद", "यूरिया", "नाइट्रोजन", "उर्वरक"]):
            ph_txt = f"{w['soil_ph']:.1f}" if w["soil_ph"] is not None else ("7.2 (अनुमानित)" if is_hi else "~7.2")
            soc_txt = f"{w['soil_soc_g_kg']} g/kg" if w["soil_soc_g_kg"] is not None else ("मध्यम" if is_hi else "moderate")
            if is_hi:
                return (
                    f"{area} की मिट्टी '{ev['soil_texture']}' है (pH: {ph_txt}, जैविक कार्बन SOC: {soc_txt})। "
                    f"यूरिया कम करने और मिट्टी की ताकत बढ़ाने के लिए अगली बार 'मूंग' या 'बरसीम' जैसी दलहन फसल ज़रूर शामिल करें। "
                    f"सही खाद मात्रा के लिए अपने सॉइल हेल्थ कार्ड की जाँच करें।"
                )
            return (
                f"Soil in {area} is {ev['soil_texture']} (pH {ph_txt}, Organic Carbon: {soc_txt}). "
                f"To restore natural nitrogen and cut urea costs, include a legume like Moongbean (+55 kg/ha N₂) or Berseem (+70 kg/ha N₂). "
                f"Confirm exact NPK doses with your local Soil Health Card."
            )

        # 5. Pest / disease / weeds
        if any(k in q for k in ["pest", "disease", "insect", "weed", "कीट", "कीड़े", "रोग", "खरपतवार"]):
            if is_hi:
                return (
                    f"लगातार एक ही फसल ({crop['hi']}) बोने से कीट व रोग बढ़ते हैं ({crop['pest_risk_on_repeat']})। "
                    f"इसे तोड़ने के लिए अगली बार {succ[0]['name_hi']} या {succ[1]['name_hi'] if len(succ) > 1 else 'दलहन'} अपनाएँ।"
                )
            return (
                f"Repeating {crop['en']} increases carryover risk ({crop['pest_risk_on_repeat']}). "
                f"Switching next season to a different family like {succ[0]['name_en']} helps naturally break pest and weed cycles."
            )

        # 6. NASA / NDVI / satellite explanations
        if any(k in q for k in ["ndvi", "nasa", "satellite", "cwsi", "evap", "उपग्रह", "नासा", "सैटेलाइट"]):
            if is_hi:
                return (
                    f"• NDVI ({w['ndvi_live']}): 10 मीटर सैटेलाइट से फसल की हरियाली बताता है (0.5+ अच्छी हरियाली, 0.25 से कम तनाव/खाली खेत)।\n"
                    f"• जड़ नमी ({w['rootzone_moisture_pct']}%): नासा डेटा से जमीन के 1 मीटर नीचे की नमी।\n"
                    f"• ध्यान दें: उपग्रह पूरे इलाके का अनुमान देता है — खेत के कोने और बोरवेल की स्थिति खुद भी जांचें।"
                )
            return (
                f"• NDVI ({w['ndvi_live']}): 10m Sentinel-2 canopy greenness (>0.5 healthy, <0.25 bare/stressed).\n"
                f"• Root Moisture ({w['rootzone_moisture_pct']}%): NASA MERRA-2 moisture across the top 1m root zone.\n"
                f"• Note: Satellite data (~50 km climate / 10m canopy) supports your judgment — always verify locally on your field."
            )

        # 7. Default / Current crop condition summary
        if is_hi:
            return (
                f"{area} ({city}) में {crop['hi']} की स्थिति: {cond['suitability_hi']} "
                f"(तनाव स्कोर {cond['stress_score_0_100']}/100, मॉडल भरोसा {cond['rf_confidence_pct']}%)।\n"
                f"• मुख्य कारण: {cond['reasons_hi'][0]}\n"
                f"• मौसम: {w['temp_max_C']}°C / {w['temp_min_C']}°C, जड़ नमी {w['rootzone_moisture_pct']}%\n"
                f"• अगली फसल सुझाव: {succ[0]['name_hi']} ({succ[0]['next_season_hi']})।"
            )
        return (
            f"Current outlook for {crop['en']} in {area}, {city}: {cond['suitability_en']} "
            f"(Stress {cond['stress_score_0_100']}/100, RF confidence {cond['rf_confidence_pct']}%).\n"
            f"• Key factor: {cond['reasons_en'][0]}\n"
            f"• Weather: {w['temp_max_C']}°C / {w['temp_min_C']}°C, Root Moisture {w['rootzone_moisture_pct']}%\n"
            f"• Top next-season crop: {succ[0]['name_en']} ({succ[0]['next_season_en']})."
        )
