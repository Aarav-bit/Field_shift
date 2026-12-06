"""Tests for Agent 1 workflow orchestration and FastAPI monitor endpoints."""

from fastapi.testclient import TestClient
from phase2_backend.monitor_app import app

client = TestClient(app)


def test_monitor_ui_and_farmers_endpoint():
    home = client.get("/")
    assert home.status_code == 200
    assert "Field Shift" in home.text

    farmers_resp = client.get("/api/farmers")
    assert farmers_resp.status_code == 200
    farmers = farmers_resp.json()["farmers"]
    assert len(farmers) == 245
    assert farmers[0]["farmer_id"] == "FRM_MRT_DAURALA_01"
    assert farmers[0]["label"] == f"{farmers[0]['area']}, {farmers[0]['city']}"


def test_agent1_status_and_invalid_trigger(monkeypatch):
    from config.settings import settings

    status_resp = client.get("/api/agent1/status")
    assert status_resp.status_code == 200
    payload = status_resp.json()
    assert "nodes" in payload
    assert "sentinel2" in payload["nodes"]

    # Unauthenticated mutation must be rejected
    unauth_run = client.post("/api/agent1/run?farmer_id=NON_EXISTENT")
    assert unauth_run.status_code == 401

    # Authenticated admin triggers unknown farmer_id -> 404
    monkeypatch.setattr(settings, "admin_api_key", "test-admin-key-123")
    bad_run = client.post(
        "/api/agent1/run?farmer_id=NON_EXISTENT",
        headers={"X-API-Key": "test-admin-key-123"},
    )
    assert bad_run.status_code == 404


def test_farmer_aerial_image_endpoint():
    img_resp = client.get("/api/farmers/FRM_MRT_DAURALA_01/aerial.jpg")
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/jpeg"
    assert len(img_resp.content) > 5000
