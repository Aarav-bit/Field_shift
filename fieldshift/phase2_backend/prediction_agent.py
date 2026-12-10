"""Agent 2: Data Processing/Refining + Trained RF/DT Stress Prediction & Spatial Analyzer."""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from config.settings import PROJECT_ROOT

ARTIFACTS_DIR = PROJECT_ROOT / "artifacts"


def _canonical_soil(soil: str, known_cols: list[str]) -> str:
    if f"soil_texture_class_{soil}" in known_cols:
        return soil
    aliases = {"Clayey Alluvium": "Clayey Loam"}
    if soil in aliases and f"soil_texture_class_{aliases[soil]}" in known_cols:
        return aliases[soil]
    return "Alluvial Loam"


def _canonical_crop(crop: str, known_crops: list[str]) -> str:
    if crop in known_crops:
        return crop
    tokens = {t.strip().lower() for t in crop.replace("(", "/").split("/") if t.strip()}
    best = None
    best_key: tuple[int, float, int] = (0, 0.0, -99)
    for cand in known_crops:
        c_tokens = {t.strip().lower() for t in cand.split("/") if t.strip()}
        overlap = len(tokens & c_tokens)
        if overlap == 0:
            continue
        jaccard = overlap / max(1, len(tokens | c_tokens))
        key = (overlap, round(jaccard, 4), -len(c_tokens))
        if key > best_key:
            best_key = key
            best = cand
    return best or "Sugarcane / Wheat"


class PredictionAgent:
    """Trained Decision Tree + Random Forest agricultural stress & anomaly predictor."""

    def __init__(self, artifacts_dir: str | Path = ARTIFACTS_DIR) -> None:
        adir = Path(artifacts_dir).resolve()
        checksums = self._load_checksums(adir)
        self.dt_model = self._verified_joblib_load(adir, "dt_stress_model.pkl", checksums)
        self.rf_model = self._verified_joblib_load(adir, "rf_stress_model.pkl", checksums)
        self.feature_cols = self._verified_joblib_load(adir, "model_features.pkl", checksums)
        self.baselines = json.loads((adir / "district_month_baselines.json").read_text(encoding="utf-8"))
        scorecard = json.loads((adir / "rotation_scorecard.json").read_text(encoding="utf-8"))
        self.metrics = scorecard.get("metrics", {})
        self.known_crops = [r["dominant_crop_system"] for r in scorecard.get("rotations", [])]

    @staticmethod
    def _load_checksums(adir: Path) -> dict[str, str]:
        manifest = adir / "checksums.sha256"
        if not manifest.exists():
            raise FileNotFoundError(f"Missing required artifact integrity manifest: {manifest}")
        expected: dict[str, str] = {}
        for line in manifest.read_text(encoding="utf-8").splitlines():
            parts = line.strip().split()
            if len(parts) == 2:
                expected[parts[1]] = parts[0].lower()
        return expected

    @staticmethod
    def _verified_joblib_load(adir: Path, filename: str, checksums: dict[str, str]) -> Any:
        target = (adir / filename).resolve()
        if not target.is_relative_to(adir):
            raise ValueError(f"Artifact path escapes artifacts directory: {filename}")
        expected_hash = checksums.get(filename)
        if not expected_hash:
            raise ValueError(f"Missing SHA-256 digest for model artifact: {filename}")
        actual_hash = hashlib.sha256(target.read_bytes()).hexdigest().lower()
        if not hmac.compare_digest(actual_hash, expected_hash):
            raise ValueError(f"Artifact checksum mismatch for {filename}; refusing unsafe unpickle")
        return joblib.load(target)

    def _get_baseline(self, district: str, month: int) -> dict[str, Any]:
        key = f"{district}|{int(month)}"
        if key in self.baselines:
            return self.baselines[key].copy()
        return self.baselines.get(f"Meerut|{int(month)}", list(self.baselines.values())[0]).copy()

    def _build_feature_row(
        self, payload: dict[str, Any], baseline: dict[str, Any]
    ) -> tuple[pd.DataFrame, dict[str, Any]]:
        row: dict[str, Any] = {col: 0 for col in self.feature_cols}
        merged = baseline.copy()
        merged.update({k: v for k, v in payload.items() if v is not None})
        merged["month"] = int(payload.get("month", datetime.now().month))

        tmax = float(merged.get("nasa_temp_max_C", 30.0))
        tmin = float(merged.get("nasa_temp_min_C", 15.0))
        merged["nasa_temp_mean_C"] = float(
            merged.get("nasa_temp_mean_C") or round((tmax + tmin) / 2.0, 2)
        )
        merged["gdd_wheat_base5"] = float(
            merged.get("gdd_wheat_base5") or max(0.0, (tmax + tmin) / 2.0 - 5.0)
        )
        merged["terminal_heat_stress_ge_35C"] = 1 if tmax >= 35.0 else 0
        merged["extreme_heatwave_ge_40C"] = 1 if tmax >= 40.0 else 0

        for k, v in merged.items():
            if k in row:
                row[k] = v

        soil = _canonical_soil(payload.get("soil_texture_class", "Alluvial Loam"), self.feature_cols)
        season = payload.get("crop_season", baseline.get("crop_season", "Rabi"))
        crop = _canonical_crop(payload.get("dominant_crop_system", "Sugarcane / Wheat"), self.known_crops)

        for prefix, val in [
            ("soil_texture_class", soil),
            ("crop_season", season),
            ("dominant_crop_system", crop),
        ]:
            col_name = f"{prefix}_{val}"
            if col_name in row:
                row[col_name] = 1

        return pd.DataFrame([row])[self.feature_cols], merged

    def _extract_farmer_reasons(self, input_df: pd.DataFrame) -> list[str]:
        node_indicator = self.dt_model.decision_path(input_df)
        leaf_id = self.dt_model.apply(input_df)[0]
        feature = self.dt_model.tree_.feature
        threshold = self.dt_model.tree_.threshold
        node_index = node_indicator.indices[node_indicator.indptr[0] : node_indicator.indptr[1]]

        reasons: list[str] = []
        seen: set[str] = set()
        for node_id in node_index:
            if node_id == leaf_id:
                continue
            f_idx = feature[node_id]
            f_name = self.feature_cols[f_idx]
            thresh = float(threshold[node_id])
            val = float(input_df.iloc[0, f_idx])
            if f_name in seen:
                continue
            seen.add(f_name)

            if f_name == "nasa_temp_max_C":
                if val > thresh:
                    reasons.append(
                        f"High daytime heat ({val:.1f}°C > {thresh:.1f}°C safe limit) — risks grain shrinkage and heat shock."
                    )
                else:
                    reasons.append(
                        f"Daytime temperature ({val:.1f}°C) is within the safe threshold ({thresh:.1f}°C)."
                    )
            elif f_name == "nasa_rootzone_soil_moisture_0_100cm":
                if val <= thresh:
                    reasons.append(
                        f"Deep root-zone soil moisture is low ({val:.2f} <= {thresh:.2f} drought line) — roots need irrigation."
                    )
                else:
                    reasons.append(
                        f"Deep soil moisture ({val:.2f}) is above the drought threshold ({thresh:.2f})."
                    )
            elif f_name == "nasa_evapotranspiration_flux_MJ":
                if val > thresh:
                    reasons.append(
                        f"High crop water demand/evaporation ({val:.2f}) — thirsty crops will deplete groundwater quickly."
                    )
                else:
                    reasons.append(
                        f"Evaporation flux is low ({val:.2f}), indicating cooler weather or limited surface moisture."
                    )
            elif f_name == "month" and int(val) == 11:
                reasons.append(
                    "November inter-season transition: fields sit between Kharif and Rabi — ideal window for a short pulse/cover crop."
                )
            elif f_name == "nasa_temp_min_C" and val <= thresh:
                reasons.append(
                    f"Low night temperature ({val:.1f}°C <= {thresh:.1f}°C) — check sensitive crops for cold/frost stress."
                )

        return reasons

    def predict(self, agent1_payload: dict[str, Any]) -> dict[str, Any]:
        """Run trained RF+DT stress classifier + NDVI 5-year anomaly + 14-day forecast rollup."""
        district = agent1_payload.get("district", "Meerut")
        month = int(agent1_payload.get("month", datetime.now().month))
        baseline = self._get_baseline(district, month)

        input_df, merged = self._build_feature_row(agent1_payload, baseline)

        probs = self.rf_model.predict_proba(input_df)[0]
        best_idx = int(np.argmax(probs))
        predicted_stress = str(self.rf_model.classes_[best_idx])
        confidence_pct = round(float(probs[best_idx] * 100.0), 1)
        certainty_band = (
            "High"
            if confidence_pct >= 75
            else ("Moderate" if confidence_pct >= 55 else "Low — inspect field locally")
        )

        why_reasons = self._extract_farmer_reasons(input_df)

        tmax = float(merged["nasa_temp_max_C"])
        tmin = float(merged["nasa_temp_min_C"])
        vpd = float(merged["vapor_pressure_deficit_vpd_kpa"])
        root_m = float(merged["nasa_rootzone_soil_moisture_0_100cm"])
        est_cwsi = round(max(0.0, min(1.0, 1.0 - root_m)), 3)

        s2_bsi_raw = agent1_payload.get("sentinel2_bsi")
        flags = {
            "terminal_heat_ge_35C": tmax >= 35.0,
            "extreme_heatwave_ge_40C": tmax >= 40.0,
            "frost_risk_le_4C": tmin <= 4.0,
            "rootzone_drought": root_m <= 0.39,
            "high_vpd_stress": vpd >= 2.0,
            "bare_soil_detected": float(s2_bsi_raw if s2_bsi_raw is not None else 0.0) > 0.12,
        }

        baseline_ndvi = float(baseline["nasa_modis_ndvi_250m"])
        s2_ndvi_raw = agent1_payload.get("sentinel2_ndvi")
        live_ndvi = float(s2_ndvi_raw if s2_ndvi_raw is not None else baseline_ndvi)
        ndvi_anomaly = round(live_ndvi - baseline_ndvi, 3)
        ndvi_status = (
            "Below 5-year normal (stressed/bare)"
            if ndvi_anomaly < -0.05
            else ("Above 5-year normal (vigorous)" if ndvi_anomaly > 0.05 else "Near 5-year normal")
        )

        forecast_14d = agent1_payload.get("forecast_14d", [])
        forecast_summary = {
            "days_analyzed": len(forecast_14d),
            "heat_days_ge_35C": sum(1 for d in forecast_14d if d.get("temp_max_C", 0) >= 35.0),
            "frost_days_le_4C": sum(1 for d in forecast_14d if d.get("temp_min_C", 99) <= 4.0),
            "estimated_cwsi": est_cwsi,
            "vpd_kpa": round(vpd, 2),
        }

        rf_acc_pct = round(float(self.metrics.get("rf_future_test_acc", 0.9288)) * 100.0, 2)
        return {
            "district": district,
            "month": month,
            "soil_texture_class": agent1_payload.get("soil_texture_class", "Alluvial Loam"),
            "current_crop": _canonical_crop(
                agent1_payload.get("dominant_crop_system", "Sugarcane / Wheat"), self.known_crops
            ),
            "stress_diagnosis": {
                "predicted_driver": predicted_stress,
                "confidence_pct": confidence_pct,
                "certainty_band": certainty_band,
                "model_used": f"RandomForestClassifier (max_depth=10, {rf_acc_pct}% future accuracy)",
            },
            "farmer_explanation_why": why_reasons,
            "alerts_and_flags": flags,
            "ndvi_5yr_anomaly": {
                "live_ndvi": round(live_ndvi, 3),
                "baseline_5yr_ndvi": round(baseline_ndvi, 3),
                "anomaly_delta": ndvi_anomaly,
                "status": ndvi_status,
            },
            "forecast_14d_stress": forecast_summary,
            "climate_shift_delta": {
                "delta_temp_max_C": round(tmax - float(baseline["nasa_temp_max_C"]), 2),
                "delta_temp_min_C": round(tmin - float(baseline["nasa_temp_min_C"]), 2),
                "delta_root_moisture": round(
                    root_m - float(baseline["nasa_rootzone_soil_moisture_0_100cm"]), 3
                ),
            },
        }


class Agent2StressPredictor:
    """Data Refining + Trained PredictionAgent + Sentinel-2 10m Quadrant Diagnostics."""

    def __init__(self, artifacts_dir: str | Path = ARTIFACTS_DIR) -> None:
        self.engine = PredictionAgent(artifacts_dir=artifacts_dir)

    def analyze(
        self,
        parcel: dict[str, Any],
        nasa_res: dict[str, Any] | None,
        live_res: dict[str, Any] | None,
        dem_res: dict[str, Any] | None,
        s2_res: dict[str, Any] | None,
    ) -> dict[str, Any]:
        """Refine DB/NRT sensors using live Open-Meteo bridge and execute ML PredictionAgent."""
        t0 = time.perf_counter()
        nasa_records = (nasa_res or {}).get("records") or []
        live_records = (live_res or {}).get("records") or []
        latest_nasa = dict((nasa_res or {}).get("latest_record") or {})
        live_by_date = {r["date"]: r for r in live_records}

        # Step 1: Data Processing & Refining — bridge CERES solar lag from real Open-Meteo irradiance
        solar_bridged = 0
        if latest_nasa and latest_nasa.get("solar_irradiance_MJ") is None:
            match = live_by_date.get(latest_nasa.get("date", ""))
            if match and match.get("solar_irradiance_MJ") is not None:
                latest_nasa["solar_irradiance_MJ"] = match["solar_irradiance_MJ"]
                solar_bridged += 1
        # If solar is still None on a day >3d ago, use mean valid recent NASA solar (real local window)
        if latest_nasa and latest_nasa.get("solar_irradiance_MJ") is None:
            valid_solars = [float(r["solar_irradiance_MJ"]) for r in nasa_records if r.get("solar_irradiance_MJ") is not None]
            if valid_solars:
                latest_nasa["solar_irradiance_MJ"] = round(sum(valid_solars[-5:]) / len(valid_solars[-5:]), 2)
                solar_bridged += 1

        # Current month & season
        now_month = datetime.now().month
        s2_summary = (s2_res or {}).get("summary") or {}
        s2_grids = (s2_res or {}).get("grids") or {}

        payload = {
            "district": parcel.get("city") or parcel.get("district", "Meerut"),
            "month": now_month,
            "soil_texture_class": parcel.get("soil_texture", "Alluvial Loam"),
            "dominant_crop_system": parcel.get("current_rotation", "Sugarcane / Wheat"),
            "nasa_temp_max_C": latest_nasa.get("temp_max_C"),
            "nasa_temp_min_C": latest_nasa.get("temp_min_C"),
            "nasa_temp_mean_C": latest_nasa.get("temp_mean_C"),
            "gdd_wheat_base5": latest_nasa.get("gdd_base5"),
            "nasa_solar_irradiance_MJ": latest_nasa.get("solar_irradiance_MJ"),
            "nasa_rainfall_mm": latest_nasa.get("rainfall_mm"),
            "nasa_relative_humidity_pct": latest_nasa.get("relative_humidity_pct"),
            "nasa_wind_speed_ms": latest_nasa.get("wind_speed_ms"),
            "nasa_surface_soil_moisture_0_5cm": latest_nasa.get("surface_soil_moisture_0_5cm"),
            "nasa_rootzone_soil_moisture_0_100cm": latest_nasa.get("rootzone_soil_moisture_0_100cm"),
            "nasa_evapotranspiration_flux_MJ": latest_nasa.get("evapotranspiration_flux_MJ"),
            "vapor_pressure_deficit_vpd_kpa": latest_nasa.get("vpd_kpa"),
            "sentinel2_ndvi": s2_summary.get("mean_ndvi"),
            "sentinel2_bsi": s2_summary.get("mean_bsi"),
            "forecast_14d": live_records,
        }

        ml_out = self.engine.predict(payload)
        quadrants = self._compute_quadrant_diagnostics(
            s2_grids.get("ndvi"), s2_grids.get("bsi"), s2_grids.get("ndwi")
        )

        # Upcoming 7-day moisture budget from live forecast
        today_str = datetime.now().date().isoformat()
        upcoming = [r for r in live_records if r["date"] >= today_str][:7] or live_records[-7:]
        fcst_rain_7d = round(sum(float(r.get("rainfall_mm") or 0.0) for r in upcoming), 2)
        fcst_et0_7d = round(sum(float(r.get("et0_fao_mm") or 0.0) for r in upcoming), 2)
        water_deficit_7d = round(max(0.0, fcst_et0_7d - fcst_rain_7d), 2)

        cwsi = float(latest_nasa.get("cwsi") or ml_out["forecast_14d_stress"]["estimated_cwsi"])
        if cwsi >= 0.65 and water_deficit_7d >= 20.0:
            irrigation_urgency = "High (Schedule Supplemental Irrigation)"
        elif cwsi >= 0.50 or water_deficit_7d >= 15.0:
            irrigation_urgency = "Moderate (Monitor Root-Zone Moisture)"
        else:
            irrigation_urgency = "Low (Root-Zone Moisture Adequate)"

        heat_days = ml_out["forecast_14d_stress"]["heat_days_ge_35C"]
        frost_days = ml_out["forecast_14d_stress"]["frost_days_le_4C"]
        vpd = float(ml_out["forecast_14d_stress"]["vpd_kpa"])
        stress_score = round(
            min(
                100.0,
                max(
                    0.0,
                    cwsi * 45.0
                    + min(30.0, water_deficit_7d * 0.8)
                    + heat_days * 5.0
                    + frost_days * 6.0
                    + max(0.0, vpd - 1.5) * 10.0,
                ),
            ),
            1,
        )

        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        return {
            "agent": "AI Agent 2 — Data Refining + RF/DT Predictor",
            "status": "ok",
            "latency_ms": elapsed_ms,
            "data_refining": {
                "nasa_records_used": len(nasa_records),
                "live_forecast_days": len(live_records),
                "solar_bridged_days": solar_bridged,
                "latest_nasa_date": latest_nasa.get("date"),
            },
            **ml_out,
            "forecast_7d": {
                "rain_mm": fcst_rain_7d,
                "et0_demand_mm": fcst_et0_7d,
                "net_water_deficit_mm": water_deficit_7d,
                "frost_risk_days": frost_days,
                "heat_shock_days": heat_days,
            },
            "irrigation_urgency": irrigation_urgency,
            "climate_stress_index_0_100": stress_score,
            "parcel_quadrant_diagnostics": quadrants,
            "drainage_relief_m": (dem_res or {}).get("relief_drop_m"),
        }

    @staticmethod
    def _compute_quadrant_diagnostics(
        ndvi_grid: list[list[float]] | None,
        bsi_grid: list[list[float]] | None,
        ndwi_grid: list[list[float]] | None = None,
    ) -> dict[str, Any]:
        """Split 10m matrix into NW/NE/SW/SE quadrants to pinpoint localized canopy/moisture stress."""
        if not ndvi_grid or not ndvi_grid[0]:
            return {"available": False}

        arr = np.array(
            [[np.nan if v is None else float(v) for v in row] for row in ndvi_grid], dtype=np.float32
        )
        bsi_arr = (
            np.array([[np.nan if v is None else float(v) for v in row] for row in bsi_grid], dtype=np.float32)
            if bsi_grid
            else np.zeros_like(arr)
        )
        ndwi_arr = (
            np.array([[np.nan if v is None else float(v) for v in row] for row in ndwi_grid], dtype=np.float32)
            if ndwi_grid
            else np.zeros_like(arr)
        )
        mid_r, mid_c = arr.shape[0] // 2, arr.shape[1] // 2

        slices = {
            "North-West": (arr[:mid_r, :mid_c], bsi_arr[:mid_r, :mid_c], ndwi_arr[:mid_r, :mid_c]),
            "North-East": (arr[:mid_r, mid_c:], bsi_arr[:mid_r, mid_c:], ndwi_arr[:mid_r, mid_c:]),
            "South-West": (arr[mid_r:, :mid_c], bsi_arr[mid_r:, :mid_c], ndwi_arr[mid_r:, :mid_c]),
            "South-East": (arr[mid_r:, mid_c:], bsi_arr[mid_r:, mid_c:], ndwi_arr[mid_r:, mid_c:]),
        }

        quads = {}
        for name, (n_sub, b_sub, w_sub) in slices.items():
            quads[name] = {
                "mean_ndvi": round(float(np.nanmean(n_sub)) if np.any(~np.isnan(n_sub)) else 0.0, 4),
                "mean_bsi": round(float(np.nanmean(b_sub)) if np.any(~np.isnan(b_sub)) else 0.0, 4),
                "mean_ndwi": round(float(np.nanmean(w_sub)) if np.any(~np.isnan(w_sub)) else 0.0, 4),
            }
        lowest_q = min(quads.items(), key=lambda kv: kv[1]["mean_ndvi"])
        highest_q = max(quads.items(), key=lambda kv: kv[1]["mean_ndvi"])

        return {
            "available": True,
            "quadrants": quads,
            "weakest_zone": lowest_q[0],
            "strongest_zone": highest_q[0],
            "intra_field_ndvi_spread": round(highest_q[1]["mean_ndvi"] - lowest_q[1]["mean_ndvi"], 4),
        }
