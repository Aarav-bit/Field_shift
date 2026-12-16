"""Agent 3: Empirical Crop Rotation Strategist (11-District Scorecard + Adaptive Farmer Priority)."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

from config.settings import PROJECT_ROOT

ARTIFACTS_DIR = PROJECT_ROOT / "artifacts"


def select_research_priority(
    prediction_res: dict[str, Any] | None,
    soilgrids: dict[str, Any] | None,
) -> tuple[str, str]:
    """Select dominant smallholder priority backed by Western UP WEF-nexus field economics."""
    pred = prediction_res or {}
    flags = pred.get("alerts_and_flags") or {}
    fcst = pred.get("forecast_14d_stress") or {}
    surf = (soilgrids or {}).get("surface_0_5cm") or {}
    soc = surf.get("soil_organic_carbon_g_kg")
    sand = surf.get("sand_pct")
    crop = str(pred.get("current_crop", "")).lower()

    # Western UP empirical findings: groundwater decline cuts net farm income 3.8-4.9% per meter ("depth penalty")
    if (
        flags.get("rootzone_drought")
        or flags.get("high_vpd_stress")
        or float(fcst.get("estimated_cwsi") or 0.0) >= 0.52
        or (sand is not None and float(sand) > 50.0)
        or int(fcst.get("heat_days_ge_35C") or 0) >= 2
    ):
        return (
            "save_water",
            "Auto-selected 'save_water': active moisture/thermal/sandy-soil stress increases groundwater pumping depth costs (~3.8-4.9% income loss per meter).",
        )

    if soc is not None and float(soc) < 10.5:
        return (
            "soil_n2",
            f"Auto-selected 'soil_n2': depleted topsoil organic carbon ({soc} g/kg) requires biological N2-fixing pulse integration to reduce chemical input costs.",
        )

    if "monoculture" in crop or len(crop.split("/")) <= 2:
        return (
            "pest_break",
            "Auto-selected 'pest_break': low crop diversity increases Phalaris minor weed and red-rot pest carryover; 3-crop rotation protects yield.",
        )

    return (
        "cash_income",
        "Auto-selected 'cash_income': soil moisture & thermal stress are favorable — maximizing smallholder net financial margin per hectare.",
    )


class RotationEngine:
    """Empirical Zone 1 Crop Rotation Recommender built on 230k-row district scorecard."""

    def __init__(self, artifacts_dir: str | Path = ARTIFACTS_DIR) -> None:
        adir = Path(artifacts_dir)
        data = json.loads((adir / "rotation_scorecard.json").read_text(encoding="utf-8"))
        self.model_metrics = data["metrics"]
        self.rotations = data["rotations"]
        self.zone_avg_et = sum(r["avg_et_demand"] for r in self.rotations) / len(self.rotations)

    @staticmethod
    def _agronomic_traits(crop_name: str) -> dict[str, Any]:
        name = crop_name.lower()
        n2_score = 5 if any(k in name for k in ["pulses", "moong", "chana", "fodder"]) else 2
        pest_score = 5 if len(crop_name.split("/")) >= 3 else (3 if len(crop_name.split("/")) == 2 else 1)
        cash_hits = sum(1 for k in ["vegetables", "potato", "mentha", "basmati", "sugarcane", "cane"] if k in name)
        cash_score = 6 if cash_hits >= 2 else (5 if cash_hits == 1 else 3)
        return {
            "n2_restoration_score": n2_score,
            "pest_break_score": pest_score,
            "cash_potential_score": cash_score,
            "fixes_nitrogen": n2_score >= 4,
            "breaks_monoculture_pests": pest_score >= 4,
        }

    def recommend(
        self,
        agent2_output: dict[str, Any],
        priority: str = "save_water",
        soilgrids: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        district = agent2_output.get("district", "Meerut")
        current_crop = agent2_output.get("current_crop", "Sugarcane / Wheat")
        stress_driver = (agent2_output.get("stress_diagnosis") or {}).get(
            "predicted_driver", "Normal Seasonal Growth"
        )

        # Normalize external soilgrids dict if full ISRIC object passed
        surf_soil = (soilgrids or {}).get("surface_0_5cm") if soilgrids and "surface_0_5cm" in soilgrids else soilgrids

        base = next((r for r in self.rotations if r["dominant_crop_system"] == current_crop), None)
        if base is None:
            base = self.rotations[0]

        candidates = [
            r
            for r in self.rotations
            if r["dominant_crop_system"] != base["dominant_crop_system"]
            and "orchard" not in r["dominant_crop_system"].lower()
            and "agroforestry" not in r["dominant_crop_system"].lower()
        ]

        scored = []
        for r in candidates:
            traits = self._agronomic_traits(r["dominant_crop_system"])
            in_district = district in r["districts"]
            water_score = max(1.0, min(5.0, (2.0 - r["avg_et_demand"]) * 4.5))

            if priority == "save_water":
                rank_val = water_score * 4.0 - r["avg_cwsi"] * 2.0 + (0.6 if in_district else 0.0)
            elif priority == "soil_n2":
                rank_val = traits["n2_restoration_score"] * 4.0 + water_score * 0.6 + (0.5 if in_district else 0.0)
            elif priority == "pest_break":
                rank_val = traits["pest_break_score"] * 3.5 + (r["healthy_days_pct"] / 10.0) + (0.4 if in_district else 0.0)
            else:  # cash_income
                rank_val = traits["cash_potential_score"] * 4.0 + (r["healthy_days_pct"] / 12.0) + (0.4 if in_district else 0.0)

            scored.append((rank_val, r, traits, in_district, round(water_score, 1)))

        scored.sort(key=lambda x: x[0], reverse=True)
        top_3_alts = scored[:3]

        is_thirsty = base["avg_et_demand"] > self.zone_avg_et
        is_stressed = stress_driver not in ["None (Optimal Agro-Environment)", "Normal Seasonal Growth"]

        if is_stressed and is_thirsty:
            suitability = "NOT IDEAL"
            verdict_msg = (
                f"{current_crop} is high-risk in {district} right now: {stress_driver} is active, "
                f"and this crop has high water demand (ET {base['avg_et_demand']:.2f})."
            )
        elif is_stressed:
            suitability = "MODERATE RISK"
            verdict_msg = (
                f"{current_crop} faces {stress_driver} in {district}. Manage irrigation closely or consider a hardier rotation."
            )
        else:
            suitability = "SUITABLE"
            verdict_msg = (
                f"{current_crop} fits current conditions in {district}, though alternative rotations can save water or rebuild soil."
            )

        soil_note = None
        if surf_soil and (surf_soil.get("sand_pct") or 0) > 50:
            soil_note = (
                f"ISRIC SoilGrids shows sandy soil ({surf_soil['sand_pct']}% sand) with lower water retention — "
                f"prioritize low-ET rotations (Mustard, Barley, Pulses)."
            )

        base_traits = self._agronomic_traits(base["dominant_crop_system"])
        strategies = [
            {
                "rank": 1,
                "role": "Current Baseline",
                "crop_rotation": base["dominant_crop_system"],
                "why_suggested": "Your existing zone crop rotation used as the empirical comparison benchmark.",
                "evidence": {
                    "avg_et_water_demand": base["avg_et_demand"],
                    "avg_cwsi_water_stress": base["avg_cwsi"],
                    "healthy_days_pct": base["healthy_days_pct"],
                    "drought_days_pct": base["drought_days_pct"],
                },
                "tradeoffs": {
                    "water": "High water use" if is_thirsty else "Moderate water use",
                    "nitrogen_n2": "Restores N2 (legume)" if base_traits["fixes_nitrogen"] else "Depletes soil N2 — needs fertilizer",
                    "pest_cycle": "Diversified" if base_traits["breaks_monoculture_pests"] else "Higher pest carryover risk",
                    "cash_income": "Strong market cash crop" if base_traits["cash_potential_score"] >= 4 else "Steady staple income",
                },
            }
        ]

        for idx, (_, alt, traits, in_dist, _w) in enumerate(top_3_alts, start=2):
            et_savings_pct = round(
                ((base["avg_et_demand"] - alt["avg_et_demand"]) / max(0.01, base["avg_et_demand"])) * 100.0, 1
            )
            water_text = (
                f"Saves ~{et_savings_pct}% crop water demand vs baseline (ET {alt['avg_et_demand']:.2f})"
                if et_savings_pct > 0
                else f"Uses {abs(et_savings_pct)}% more water than baseline (ET {alt['avg_et_demand']:.2f})"
            )
            local_proof = (
                f"Already proven in {district}"
                if in_dist
                else f"Proven across {alt['districts_count']} Zone-1 district(s)"
            )
            strategies.append(
                {
                    "rank": idx,
                    "role": "Suggested Alternative",
                    "crop_rotation": alt["dominant_crop_system"],
                    "why_suggested": f"Matches '{priority}' priority ({local_proof}).",
                    "et_savings_pct": et_savings_pct,
                    "evidence": {
                        "avg_et_water_demand": alt["avg_et_demand"],
                        "avg_cwsi_water_stress": alt["avg_cwsi"],
                        "healthy_days_pct": alt["healthy_days_pct"],
                        "drought_days_pct": alt["drought_days_pct"],
                    },
                    "tradeoffs": {
                        "water": water_text,
                        "nitrogen_n2": "Pulses naturally restore soil nitrogen" if traits["fixes_nitrogen"] else "Standard nitrogen requirement",
                        "pest_cycle": "3-crop rotation interrupts pest/disease cycles" if traits["breaks_monoculture_pests"] else "Moderate pest break",
                        "cash_income": "High-value cash/vegetable component" if traits["cash_potential_score"] >= 4 else "Reliable grain/oilseed market",
                    },
                }
            )

        return {
            "farmer_verdict": {
                "suitability_status": suitability,
                "plain_english_summary": verdict_msg,
                "soilgrids_note": soil_note,
            },
            "priority_used": priority,
            "ranked_4_rotations": strategies,
            "data_gaps_and_local_review": [
                "NASA POWER (~50km) and SoilGrids (250m) capture regional clusters, not exact borewell depth.",
                "Sentinel-2 (10m) maps within-field stress corners, delayed only under heavy cloud cover.",
                "Verify local mandi prices, seed stock, and KVK advice before shifting full acreage.",
            ],
            "model_transparency_meta": self.model_metrics,
        }


class Agent3RotationAdvisor:
    """Backend orchestrator adapter wrapping RotationEngine with adaptive smallholder priority."""

    def __init__(self, artifacts_dir: str | Path = ARTIFACTS_DIR) -> None:
        self.engine = RotationEngine(artifacts_dir=artifacts_dir)

    def recommend(
        self,
        parcel: dict[str, Any],
        soilgrids_res: dict[str, Any] | None,
        prediction_res: dict[str, Any] | None,
        priority: str | None = None,
    ) -> dict[str, Any]:
        t0 = time.perf_counter()
        if priority and priority in ("save_water", "soil_n2", "pest_break", "cash_income"):
            chosen_prio, prio_reason = priority, f"Explicit priority '{priority}' requested."
        else:
            chosen_prio, prio_reason = select_research_priority(prediction_res, soilgrids_res)

        agent2_input = prediction_res or {
            "district": parcel.get("city") or parcel.get("district", "Meerut"),
            "current_crop": parcel.get("current_rotation", "Sugarcane / Wheat"),
            "stress_diagnosis": {"predicted_driver": "Normal Seasonal Growth"},
            "alerts_and_flags": {},
        }
        res = self.engine.recommend(agent2_input, priority=chosen_prio, soilgrids=soilgrids_res)
        res["agent"] = "AI Agent 3 — Empirical RotationEngine"
        res["status"] = "ok"
        res["latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        res["priority_rationale"] = prio_reason
        return res
