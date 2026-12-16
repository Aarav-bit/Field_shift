"""Tests for farmer crop suitability check, next-season successor planner, and chatbot."""

from fastapi.testclient import TestClient

from phase2_backend.monitor_app import app

client = TestClient(app)


def test_crop_catalog_endpoint():
    res = client.get("/api/crops/catalog")
    assert res.status_code == 200
    crops = res.json()["crops"]
    ids = {c["id"] for c in crops}
    assert {"wheat", "paddy", "sugarcane", "mustard", "maize", "moong"}.issubset(ids)


def test_crop_check_condition_and_successors():
    # Evaluate Wheat in Meerut during Rabi (November)
    rabi_res = client.post(
        "/api/zones/FRM_MRT_DAURALA_01/crop-check",
        json={"crop": "wheat", "month": 11, "priority": "save_water"},
    )
    assert rabi_res.status_code == 200
    data = rabi_res.json()
    assert data["selected_crop"]["id"] == "wheat"
    assert data["condition_assessment"]["in_ideal_season"] is True
    assert data["condition_assessment"]["rf_confidence_pct"] > 0
    assert len(data["condition_assessment"]["reasons_hi"]) >= 1
    assert len(data["successor_crops"]) >= 3
    assert data["successor_crops"][0]["crop_id"] == "moong"
    assert len(data["rotation_comparison"]["ranked_4_rotations"]) == 4
    assert data["priority_focus"]["effective_priority"] == "save_water"
    assert len(data["crop_pressures_and_actions"]["pressures"]) == 4
    assert len(data["crop_pressures_and_actions"]["immediate_actions"]) == 4

    # Switching priority to cash_income for Wheat MUST change top successor & top rotation
    cash_res = client.post(
        "/api/zones/FRM_MRT_DAURALA_01/crop-check",
        json={"crop": "wheat", "month": 11, "priority": "cash_income"},
    )
    assert cash_res.status_code == 200
    cash_data = cash_res.json()
    assert cash_data["priority_focus"]["effective_priority"] == "cash_income"
    assert cash_data["successor_crops"][0]["crop_id"] in ("vegetables", "sugarcane")
    assert cash_data["successor_crops"][0]["crop_id"] != data["successor_crops"][0]["crop_id"]
    assert (
        cash_data["rotation_comparison"]["ranked_4_rotations"][1]["crop_rotation"]
        != data["rotation_comparison"]["ranked_4_rotations"][1]["crop_rotation"]
    )

    # Switching priority to soil_n2 for Paddy highlights nitrogen-fixing / legume rotations
    n2_res = client.post(
        "/api/zones/FRM_MRT_DAURALA_01/crop-check",
        json={"crop": "paddy", "month": 7, "priority": "soil_n2"},
    )
    assert n2_res.status_code == 200
    n2_data = n2_res.json()
    assert n2_data["priority_focus"]["effective_priority"] == "soil_n2"
    assert n2_data["successor_crops"][0]["fixes_nitrogen"] is True

    # Simulate +6C heat shock in May on Wheat -> should flag high stress / not ideal
    heat_res = client.post(
        "/api/zones/FRM_MRT_DAURALA_01/crop-check",
        json={"crop": "wheat", "month": 5, "temp_delta_c": 4.0, "moisture_delta_pct": -20.0},
    )
    assert heat_res.status_code == 200
    heat_data = heat_res.json()
    assert heat_data["condition_assessment"]["suitability"] == "NOT IDEAL"
    assert heat_data["condition_assessment"]["stress_score_0_100"] >= 60.0


def test_farmer_chatbot_en_and_hi():
    hi_res = client.post(
        "/api/chat",
        json={
            "message": "गेहूँ के बाद अगली फसल क्या लगाएं?",
            "zone_id": "FRM_MRT_DAURALA_01",
            "crop": "wheat",
            "lang": "hi",
        },
    )
    assert hi_res.status_code == 200
    hi_body = hi_res.json()
    assert hi_body["lang"] == "hi"
    assert "मूंग" in hi_body["reply"] or "फसल" in hi_body["reply"]
    assert len(hi_body["suggested_followups"]) >= 3

    en_res = client.post(
        "/api/chat",
        json={
            "message": "What is my soil moisture and when should I irrigate?",
            "zone_id": "MZN_01",
            "crop": "sugarcane",
            "lang": "en",
        },
    )
    assert en_res.status_code == 200
    en_body = en_res.json()
    assert en_body["lang"] == "en"
    assert "%" in en_body["reply"]
