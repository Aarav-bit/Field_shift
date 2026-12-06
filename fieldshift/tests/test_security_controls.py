"""Security verification tests for auth, sessions, CSRF, IDOR, headers, CORS, SSRF, and integrity checks."""

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from config.settings import settings
from phase1_ingest.sentinel2_stac_client import _validate_scene_id, _validate_stac_asset_url
from phase2_backend.monitor_app import app
from phase2_backend.prediction_agent import PredictionAgent
from phase2_backend.security import rate_limiter


def test_security_headers_and_redacted_health():
    client = TestClient(app)
    html_res = client.get("/")
    assert html_res.status_code == 200
    assert html_res.headers["x-content-type-options"] == "nosniff"
    assert html_res.headers["x-frame-options"] == "DENY"
    assert html_res.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    csp = html_res.headers["content-security-policy"]
    assert "frame-ancestors 'none'" in csp
    assert "'unsafe-inline'" not in csp.split("script-src")[1].split(";")[0]

    health = client.get("/api/health")
    assert health.status_code == 200
    db_info = health.json()["database"]
    assert "url" not in db_info
    assert db_info["configured"] is True


def test_cors_blocks_arbitrary_origin_and_allows_configured():
    client = TestClient(app)
    evil = client.options(
        "/api/zones",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert evil.headers.get("access-control-allow-origin") != "*"
    assert evil.headers.get("access-control-allow-origin") != "https://evil.example"

    good = client.get("/api/zones", headers={"Origin": "http://localhost:5173"})
    assert good.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert good.headers.get("access-control-allow-credentials") == "true"


def test_auth_session_csrf_role_and_idor_enforcement(monkeypatch):
    rate_limiter._hits.clear()
    monkeypatch.setattr(settings, "admin_api_key", "super-secret-admin-key")
    client = TestClient(app)

    # Unauthenticated calls fail closed
    assert client.post("/api/workflow/run?farmer_id=FRM_MRT_DAURALA_01").status_code == 401
    assert client.post("/api/zone1/batch-sync?city=Meerut").status_code == 401
    assert client.post("/api/scheduler/toggle").status_code == 401

    # Sign in as farmer bound to FRM_MRT_DAURALA_01
    login = client.post(
        "/api/auth/session",
        json={
            "role": "farmer",
            "name": "Ramesh Kumar",
            "zone_id": "FRM_MRT_DAURALA_01",
            "priority": "save_water",
        },
    )
    assert login.status_code == 200
    csrf = login.json()["csrf_token"]
    assert csrf
    set_cookie = login.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie

    # Missing CSRF rejected
    no_csrf = client.post("/api/workflow/run?farmer_id=FRM_MRT_DAURALA_01")
    assert no_csrf.status_code == 403

    # IDOR check: farmer cannot run workflow for another zone even with valid CSRF
    idor = client.post(
        "/api/workflow/run?farmer_id=MZN_01",
        headers={"X-CSRF-Token": csrf},
    )
    assert idor.status_code == 403

    # Role check: farmer cannot access admin endpoints
    assert (
        client.post("/api/scheduler/toggle", headers={"X-CSRF-Token": csrf}).status_code == 403
    )
    assert (
        client.post("/api/zone1/batch-sync?city=Meerut", headers={"X-CSRF-Token": csrf}).status_code
        == 403
    )

    # Input validation check
    assert (
        client.post(
            "/api/workflow/run?farmer_id=FRM_MRT_DAURALA_01&priority=bad_value",
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/zone1/batch-sync?city=Bad$City",
            headers={"X-API-Key": "super-secret-admin-key"},
        ).status_code
        == 422
    )

    # Logout clears session
    out = client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf})
    assert out.status_code == 200
    assert client.get("/api/auth/session").json()["authenticated"] is False


def test_stac_ssrf_and_scene_id_validation():
    ok = _validate_stac_asset_url(
        "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/43/R/GP/2026/12/B04.tif"
    )
    assert ok.startswith("https://")

    for bad in [
        "http://169.254.169.254/latest/meta-data/",
        "file:///etc/passwd",
        "/vsicurl/https://evil.example/a.tif",
        "https://evil.example/a.tif",
        "https://user:pass@sentinel-cogs.s3.us-west-2.amazonaws.com/a.tif",
    ]:
        with pytest.raises(ValueError):
            _validate_stac_asset_url(bad)

    assert _validate_scene_id("S2A_MSIL2A_20261201_T43RGP") == "S2A_MSIL2A_20261201_T43RGP"
    with pytest.raises(ValueError):
        _validate_scene_id("../evil")


def test_prediction_agent_rejects_tampered_artifact_checksum(tmp_path: Path):
    (tmp_path / "checksums.sha256").write_text("0" * 64 + "  dt_stress_model.pkl\n", encoding="utf-8")
    (tmp_path / "dt_stress_model.pkl").write_bytes(b"not-a-valid-untrusted-pickle")
    with pytest.raises(ValueError, match="checksum mismatch"):
        PredictionAgent(artifacts_dir=tmp_path)
