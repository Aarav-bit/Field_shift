"""Comprehensive unit & integration tests for restructured Zone 1 multi-agent pipeline."""

from fastapi.testclient import TestClient

from phase1_ingest.agent1_fetcher import get_farmer_by_id
from phase2_backend.main_agent import MainSupervisorAgent
from phase2_backend.monitor_app import app
from phase2_backend.prediction_agent import Agent2StressPredictor, PredictionAgent
from phase2_backend.rotation_engine import Agent3RotationAdvisor, RotationEngine

client = TestClient(app)


def test_user_prediction_agent_and_rotation_engine_artifacts():
    p2 = PredictionAgent()
    out2 = p2.predict(
        {
            "district": "Meerut",
            "month": 5,
            "soil_texture_class": "Alluvial Loam",
            "dominant_crop_system": "Sugarcane / Wheat",
            "nasa_temp_max_C": 40.5,
            "nasa_temp_min_C": 25.8,
            "nasa_rootzone_soil_moisture_0_100cm": 0.35,
            "vapor_pressure_deficit_vpd_kpa": 3.4,
            "sentinel2_ndvi": 0.38,
            "sentinel2_bsi": 0.12,
        }
    )
    assert out2["stress_diagnosis"]["predicted_driver"] == "Extreme Heat & Soil Moisture Deficit"
    assert out2["stress_diagnosis"]["confidence_pct"] >= 85.0
    assert out2["alerts_and_flags"]["extreme_heatwave_ge_40C"] is True
    assert len(out2["farmer_explanation_why"]) >= 1

    r3 = RotationEngine()
    out3 = r3.recommend(out2, priority="save_water")
    assert out3["farmer_verdict"]["suitability_status"] == "NOT IDEAL"
    assert len(out3["ranked_4_rotations"]) == 4
    assert out3["ranked_4_rotations"][0]["role"] == "Current Baseline"


def test_agent2_refining_solar_lag_and_quadrants():
    from datetime import date, timedelta

    farmer = get_farmer_by_id("FRM_MRT_DAURALA_01")
    nasa = {
        "records": [{"date": "2026-11-28", "solar_irradiance_MJ": 12.1}],
        "latest_record": {
            "date": "2026-11-29",
            "temp_max_C": 27.0,
            "temp_min_C": 12.5,
            "temp_mean_C": 19.7,
            "solar_irradiance_MJ": None,  # Simulated NASA CERES lag
            "cwsi": 0.68,
            "vpd_kpa": 1.9,
            "rootzone_soil_moisture_0_100cm": 0.37,
        },
    }
    today = date.today()
    live = {
        "heat_alert_days": 1,
        "frost_alert_days": 0,
        "records": [
            {"date": "2026-11-29", "solar_irradiance_MJ": 11.4, "rainfall_mm": 0.0, "et0_fao_mm": 4.2, "vpd_kpa": 1.8, "temp_max_C": 27.0, "temp_min_C": 12.5}
        ]
        + [
            {"date": (today + timedelta(days=i)).isoformat(), "solar_irradiance_MJ": 11.5, "rainfall_mm": 0.0, "et0_fao_mm": 4.5, "vpd_kpa": 1.8, "temp_max_C": 26.0, "temp_min_C": 11.0}
            for i in range(7)
        ],
    }
    dem = {"relief_drop_m": 9.0}
    s2 = {
        "summary": {"mean_ndvi": 0.50, "mean_bsi": 0.02},
        "grids": {
            "ndvi": [
                [0.70, 0.72, 0.30, 0.32],
                [0.68, 0.71, 0.28, 0.31],
                [0.55, 0.54, 0.52, 0.53],
                [0.56, 0.55, 0.50, 0.51],
            ],
            "bsi": [[0.0] * 4 for _ in range(4)],
            "ndwi": [[0.05] * 4 for _ in range(4)],
        },
    }

    res = Agent2StressPredictor().analyze(farmer, nasa, live, dem, s2)
    assert res["status"] == "ok"
    assert res["data_refining"]["solar_bridged_days"] == 1
    assert "High" in res["irrigation_urgency"]
    assert res["parcel_quadrant_diagnostics"]["weakest_zone"] == "North-East"
    assert res["parcel_quadrant_diagnostics"]["strongest_zone"] == "North-West"


def test_agent3_adaptive_priority_selection():
    farmer = get_farmer_by_id("FRM_MRT_DAURALA_01")
    soil_dry = {"surface_0_5cm": {"soil_organic_carbon_g_kg": 14.0, "sand_pct": 55.0}}
    pred_dry = {
        "district": "Meerut",
        "current_crop": "Sugarcane / Wheat",
        "stress_diagnosis": {"predicted_driver": "Root-Zone Soil Drought"},
        "alerts_and_flags": {"rootzone_drought": True},
        "forecast_14d_stress": {"estimated_cwsi": 0.62, "heat_days_ge_35C": 0},
    }
    rot = Agent3RotationAdvisor()
    auto_res = rot.recommend(farmer, soil_dry, pred_dry)
    assert auto_res["priority_used"] == "save_water"
    assert len(auto_res["ranked_4_rotations"]) == 4

    soil_low_soc = {"surface_0_5cm": {"soil_organic_carbon_g_kg": 8.0, "sand_pct": 35.0}}
    pred_ok = {
        "district": "Meerut",
        "current_crop": "Sugarcane / Wheat",
        "stress_diagnosis": {"predicted_driver": "Normal Seasonal Growth"},
        "alerts_and_flags": {},
        "forecast_14d_stress": {"estimated_cwsi": 0.35, "heat_days_ge_35C": 0},
    }
    n2_res = rot.recommend(farmer, soil_low_soc, pred_ok)
    assert n2_res["priority_used"] == "soil_n2"


def test_main_agent_supervisor_and_storm_detection(monkeypatch):
    sup = MainSupervisorAgent()
    parcel = get_farmer_by_id("FRM_MRT_DAURALA_01")
    audit = sup.audit_pipeline(
        parcel=parcel,
        node_outputs={"soilgrids": {"surface_0_5cm": {"ph": 7.3, "soil_organic_carbon_g_kg": 15.0}}},
        node_statuses={"soilgrids": "error", "nasa_power": "success"},
        hazard_report={
            "alert_level": "HIGH",
            "show_hazard_banner": True,
            "active_disaster_alerts": [{"provider": "GDACS", "title": "Bay Cyclone", "distance_km": 450.0, "advice": "Drain excess water."}],
            "feed_errors": [],
        },
        prediction_res={"stress_diagnosis": {"confidence_pct": 92.0}},
        rotation_res={"priority_used": "save_water"},
    )
    assert audit["overall_integrity"] == "ERROR_PARTIAL"
    assert "soilgrids" in audit["error_nodes"]
    assert any("HIGH SEVERITY HAZARD" in a for a in audit["anomalies"])

    # Verify expired GDACS cyclones (iscurrent="false", e.g. ARNAB-26) are ignored
    import phase2_backend.main_agent as ma
    monkeypatch.setattr(
        ma,
        "_get_global_disaster_feeds",
        lambda: {
            "cached": True,
            "errors": [],
            "feeds_checked": ["GDACS Active Alerts"],
            "eonet_events": [],
            "gdacs_features": [
                {
                    "geometry": {"type": "Point", "coordinates": [81.8, 16.4]},
                    "properties": {
                        "name": "Tropical Cyclone ARNAB-26",
                        "eventtype": "TC",
                        "iscurrent": "false",
                        "todate": "2026-10-28T06:00:00",
                        "alertlevel": "Red",
                    },
                }
            ],
        },
    )
    clean_haz = sup.scan_nearby_disasters(29.118, 77.721, "Daurala", "Meerut", {"records": [{"date": "2026-12-03", "wind_gusts_kmh": 12.0, "rainfall_mm": 0.0}]})
    assert clean_haz["alert_level"] == "NONE"
    assert clean_haz["show_hazard_banner"] is False
    assert clean_haz["active_disaster_alerts"] == []


def test_workflow_and_zone1_endpoints():
    st = client.get("/api/workflow/status")
    assert st.status_code == 200
    nodes = st.json()["nodes"]
    assert "main_agent" in nodes
    assert "agent2_predict" in nodes
    assert "agent4_ollama" in nodes

    health = client.get("/api/health")
    assert health.status_code == 200
    hb = health.json()
    assert hb["database"]["parcels_registered"] == 245
    assert hb["database"]["cities_covered"] == 11

    cities = client.get("/api/zone1/cities")
    assert cities.status_code == 200
    assert cities.json()["cities_count"] == 11

    filtered = client.get("/api/zones?city=Muzaffarnagar")
    assert filtered.status_code == 200
    assert filtered.json()["total_areas"] == 20

    rot = client.get("/api/zones/MZN_01/rotations")
    assert rot.status_code == 200
    assert rot.json()["city"] == "Muzaffarnagar"
    assert len(rot.json()["ranked_4_rotations"]) == 4

    hm = client.get("/api/zones/FRM_MRT_DAURALA_01/heatmap")
    assert hm.status_code == 200
    assert "grids" in hm.json()

    tele = client.get("/api/zones/FRM_MRT_DAURALA_01/telemetry?days=30")
    assert tele.status_code == 200
    assert tele.json()["count"] >= 1


def test_delta_sync_real_only_paths():
    from phase2_backend.delta_sync import (
        check_and_sync_dem,
        check_and_sync_live_weather,
        check_and_sync_nasa_power,
        check_and_sync_soil,
    )

    nasa = check_and_sync_nasa_power("FRM_MRT_DAURALA_01", 29.118, 77.721)
    assert nasa["status"] == "ok"
    assert nasa["sync_action"] in ("db_match_skip", "delta_updated")
    assert nasa["record_count"] >= 15

    live = check_and_sync_live_weather("FRM_MRT_DAURALA_01", 29.118, 77.721)
    assert live["status"] == "ok"
    assert live["sync_action"] in ("db_match_skip", "delta_updated")

    soil = check_and_sync_soil("FRM_MRT_DAURALA_01", 29.118, 77.721, "Alluvial Loam")
    assert soil["status"] == "ok"
    assert "ISRIC SoilGrids" in soil["source"]

    dem = check_and_sync_dem("FRM_MRT_DAURALA_01", [77.7175, 29.1150, 77.7245, 29.1210])
    assert dem["status"] == "ok"
    assert dem["sync_action"] in ("db_match_skip", "fetched_new")


def test_production_invariants_245_zones_and_cloud_mask():
    import json
    from phase2_backend.prediction_agent import _canonical_crop, _canonical_soil, PredictionAgent

    pa = PredictionAgent()
    assert _canonical_crop("Mustard / Wheat", pa.known_crops) == "Wheat / Mustard"
    assert _canonical_crop("Barley / Mustard / Potato", pa.known_crops) == "Potato / Barley / Mustard"

    reg = json.loads(open("config/zone1_farmers_registry.json", encoding="utf-8").read())["farmers"]
    assert len(reg) == 245
    for z in reg:
        s = _canonical_soil(z["soil_texture"], pa.feature_cols)
        c = _canonical_crop(z["current_rotation"], pa.known_crops)
        assert s != "Alluvial Loam" or z["soil_texture"] == "Alluvial Loam"
        assert c in pa.known_crops

    quads = Agent2StressPredictor._compute_quadrant_diagnostics(
        [[0.7, None, 0.3, 0.3], [0.7, 0.7, None, 0.3], [0.5, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
        [[0.0, None, 0.1, 0.1], [0.0, 0.0, None, 0.1], [0.05] * 4, [0.05] * 4],
        [[0.1, None, -0.1, -0.1], [0.1, 0.1, None, -0.1], [0.0] * 4, [0.0] * 4],
    )
    assert quads["available"] is True
    assert quads["weakest_zone"] == "North-East"
    assert quads["quadrants"]["North-West"]["mean_ndvi"] > 0.65


def test_persisted_forecast_retains_et0_and_gusts():
    from phase2_backend.delta_sync import check_and_sync_live_weather

    live = check_and_sync_live_weather("FRM_MRT_DAURALA_01", 29.118, 77.721)
    assert live["status"] == "ok"
    assert any(r.get("et0_fao_mm") is not None for r in live["records"])
    assert any(r.get("wind_gusts_kmh") is not None for r in live["records"])


def test_multi_objective_rotations_ranking():
    resp = client.get("/api/zones/FRM_MRT_DAURALA_01/rotations?priorities=save_water,soil_n2,pest_break")
    assert resp.status_code == 200
    body = resp.json()
    assert body["priorities_used"] == ["save_water", "soil_n2", "pest_break"]
    assert len(body["ranked_4_rotations"]) == 4
    assert len(body["all_rotations"]) > 10
    assert "combined goals" in body["ranked_4_rotations"][1]["why_suggested"].lower()

    # Order independence: clicking goals in reverse order yields the exact same #1 alternative
    resp_rev = client.get("/api/zones/FRM_MRT_DAURALA_01/rotations?priorities=pest_break,soil_n2,save_water")
    assert resp_rev.status_code == 200
    assert (
        resp_rev.json()["ranked_4_rotations"][1]["crop_rotation"]
        == body["ranked_4_rotations"][1]["crop_rotation"]
    )

    # Single pest_break vs multi-objective water+soil yields distinct optimal recommendations
    resp_pest = client.get("/api/zones/FRM_MRT_DAURALA_01/rotations?priorities=pest_break")
    assert resp_pest.status_code == 200
    assert (
        resp_pest.json()["ranked_4_rotations"][1]["crop_rotation"]
        != body["ranked_4_rotations"][1]["crop_rotation"]
    )

    bad = client.get("/api/zones/FRM_MRT_DAURALA_01/rotations?priorities=save_water,invalid_goal")
    assert bad.status_code == 422


def test_zone_telemetry_auto_refreshes_stale_forecast(monkeypatch, tmp_path):
    from contextlib import contextmanager
    from datetime import date, timedelta
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from phase2_backend.database import Base
    from phase2_backend.models import DailyTelemetry, FarmParcel
    import phase2_backend.monitor_app as ma

    test_engine = create_engine(f"sqlite:///{tmp_path / 'telemetry_test.db'}", future=True)
    Base.metadata.create_all(test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)

    @contextmanager
    def fake_session():
        s = TestSession()
        try:
            yield s
        finally:
            s.close()

    today = date.today()
    with fake_session() as s:
        s.add(
            FarmParcel(
                farmer_id="FRM_MRT_DAURALA_01",
                farmer_name="Daurala",
                district="Meerut",
                tehsil="Sardhana",
                block="Daurala",
                cluster_id="MRT",
                parcel_name="Daurala, Meerut",
                lat=29.118,
                lon=77.721,
                bbox_json="[77.7175, 29.115, 77.7245, 29.121]",
                area_hectares=3.0,
                soil_texture="Alluvial Loam",
                current_rotation="Sugarcane / Fodder",
                priority_default="save_water",
            )
        )
        s.add(
            DailyTelemetry(
                farmer_id="FRM_MRT_DAURALA_01",
                date=today.isoformat(),
                source="live_forecast",
                temp_max_c=19.9,
                temp_min_c=7.9,
                temp_mean_c=13.9,
                rainfall_mm=0.0,
                vpd_kpa=0.7,
                gdd_base5=8.9,
            )
        )
        s.commit()

    sample_records = [
        {
            "date": (today + timedelta(days=offset)).isoformat(),
            "temp_max_C": 21.0 + offset,
            "temp_min_C": 8.0 + offset,
            "temp_mean_C": 14.5 + offset,
            "rainfall_mm": 0.5 if offset == 2 else 0.0,
            "relative_humidity_pct": 62.0,
            "solar_irradiance_MJ": 12.5,
            "wind_speed_ms": 2.5,
            "wind_gusts_kmh": 14.0,
            "weather_code": 61 if offset == 2 else 1,
            "et0_fao_mm": 2.1,
            "vpd_kpa": 0.75,
            "gdd_base5": 9.5,
            "heat_stress_ge_35C": False,
            "frost_risk_le_4C": False,
        }
        for offset in range(7)
    ]

    called = {"count": 0}

    def fake_sync(zone_id, lat, lon):
        called["count"] += 1
        return {"sync_action": "delta_updated", "records": sample_records}

    monkeypatch.setattr(ma, "get_db_session", fake_session)
    monkeypatch.setattr(ma, "check_and_sync_live_weather", fake_sync)
    resp = client.get("/api/zones/FRM_MRT_DAURALA_01/telemetry?days=45")
    assert resp.status_code == 200
    body = resp.json()
    today_str = today.isoformat()
    upcoming = [r for r in body["records"] if r["date"] >= today_str]
    assert len(upcoming) == 7
    assert called["count"] == 1
