"""AI Agent 3 Synthesizer: Gemini / Ollama Advisory (shows Hazards ONLY at HIGH severity)."""

from __future__ import annotations

import json
import re
import time
from typing import Any
import requests

from config.settings import settings

_SAFE_MODEL_RE = re.compile(r"^[A-Za-z0-9._-]{2,64}$")


class OllamaAgronomistAgent:
    """Synthesizes Agent 2 diagnosis, Agent 3 rotations & verified high hazards via Gemini or Ollama."""

    def synthesize(
        self,
        parcel: dict[str, Any],
        s2_res: dict[str, Any] | None,
        soil_res: dict[str, Any] | None,
        prediction_res: dict[str, Any],
        rotation_res: dict[str, Any],
        hazard_res: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        t0 = time.perf_counter()

        area_name = parcel.get("area") or parcel.get("farmer_name")
        city_name = parcel.get("city") or parcel.get("district")
        s2_sum = (s2_res or {}).get("summary") or {}
        quad = prediction_res.get("parcel_quadrant_diagnostics") or {}
        soil_surf = (soil_res or {}).get("surface_0_5cm") or {}
        climate_delta = prediction_res.get("climate_shift_delta") or {}
        diag = prediction_res.get("stress_diagnosis") or {}

        ranked = rotation_res.get("ranked_4_rotations") or []
        best_alt = ranked[1] if len(ranked) > 1 else (ranked[0] if ranked else {})
        verdict = rotation_res.get("farmer_verdict") or {}

        haz = hazard_res or {}
        show_hazard = bool(haz.get("show_hazard_banner"))

        grounded_context: dict[str, Any] = {
            "zone": f"{area_name}, {city_name}",
            "crop": prediction_res.get("current_crop") or parcel.get("current_rotation"),
            "stress": diag.get("predicted_driver"),
            "conf_pct": diag.get("confidence_pct"),
            "field_state": s2_sum.get("detected_field_state", "Unknown"),
            "ndvi": s2_sum.get("mean_ndvi"),
            "temp_delta_C": climate_delta.get("delta_temp_max_C"),
            "weak_quad": quad.get("weakest_zone"),
            "irrigation": prediction_res.get("irrigation_urgency"),
            "soil_ph": soil_surf.get("ph"),
            "soil_soc": soil_surf.get("soil_organic_carbon_g_kg"),
            "suitability": verdict.get("suitability_status"),
            "priority": rotation_res.get("priority_used"),
            "top_alt": best_alt.get("crop_rotation"),
            "alt_water": (best_alt.get("tradeoffs") or {}).get("water"),
        }

        if show_hazard:
            grounded_context["high_severity_alerts"] = [
                f"{a['title']} ({a['distance_km']}km)" for a in (haz.get("active_disaster_alerts") or [])[:2]
            ] + [f"{d['date']}: {', '.join(d['hazards'])}" for d in (haz.get("local_14d_severe_weather") or [])[:2]]

        temp_delta_val = climate_delta.get("delta_temp_max_C")
        hazard_instruction = (
            '- "disaster_and_climate_alert": 1-2 sentences warning farmers about high_severity_alerts + temp_delta_C.'
            if show_hazard
            else (
                f'- "climate_outlook": 1 concise sentence explaining the {temp_delta_val}°C temperature delta vs the 5-year normal (no severe hazards active).'
                if temp_delta_val is not None
                else '- "climate_outlook": 1 concise sentence summarizing seasonal weather stability (no severe hazards active).'
            )
        )

        prompt = (
            "Indian farm advisor. Use ONLY FACTS JSON. Be concise (<=18 words/sentence). Return ONLY a valid JSON object with keys:\n"
            '- "area_summary": 2 sentences on stress, NDVI field_state, irrigation.\n'
            f"{hazard_instruction}\n"
            '- "quadrant_action": 1 sentence for weak_quad.\n'
            '- "rotation_rationale": 1-2 sentences on suitability & top_alt.\n'
            '- "immediate_farmer_checklist": array of 3 crisp 7-day action strings.\n'
            f"FACTS: {json.dumps(grounded_context, separators=(',', ':'))}"
        )

        use_gemini = bool(settings.gemini_api_key)
        active_model = settings.gemini_model if use_gemini else settings.ollama_model

        try:
            if use_gemini:
                parsed = self._call_gemini(prompt)
                mode = "gemini_live"
            else:
                parsed = self._call_ollama(prompt)
                mode = "ollama_live"

            elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
            return {
                "agent": f"AI Agent 3 — Climate, Rotation & Advisory ({active_model})",
                "status": "ok",
                "mode": mode,
                "model": active_model,
                "latency_ms": elapsed_ms,
                "show_hazard_banner": show_hazard,
                "advisory": parsed,
                "grounded_facts": grounded_context,
            }
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
            fallback: dict[str, Any] = {
                "area_summary": (
                    f"{area_name} ({city_name}) shows '{diag.get('predicted_driver')}' "
                    f"({diag.get('confidence_pct')}% RF confidence), NDVI {s2_sum.get('mean_ndvi')}. "
                    f"Irrigation urgency: {prediction_res.get('irrigation_urgency')}."
                ),
                "quadrant_action": f"Inspect the {quad.get('weakest_zone')} quadrant first.",
                "rotation_rationale": (
                    f"{verdict.get('plain_english_summary', '')} Consider '{best_alt.get('crop_rotation')}'."
                ),
                "immediate_farmer_checklist": [
                    f"Inspect root-zone moisture in {quad.get('weakest_zone')} quadrant.",
                    "Check Soil Health Card nutrients before fertilizer top-dressing.",
                    "Confirm mandi prices & seed stock before seasonal crop shift.",
                ],
            }
            if show_hazard:
                fallback["disaster_and_climate_alert"] = haz.get("summary")
            else:
                fallback["climate_outlook"] = (
                    f"Temperature anomaly vs 5-yr baseline is {climate_delta.get('delta_temp_max_C')}°C; no active severe disasters."
                )
            return {
                "agent": f"AI Agent 3 — Climate, Rotation & Advisory ({active_model})",
                "status": "degraded",
                "mode": "deterministic_fallback",
                "model": active_model,
                "error": self._safe_error_summary(exc),
                "latency_ms": elapsed_ms,
                "show_hazard_banner": show_hazard,
                "advisory": fallback,
                "grounded_facts": grounded_context,
            }

    @staticmethod
    def _safe_error_summary(exc: Exception) -> str:
        if isinstance(exc, requests.HTTPError) and exc.response is not None:
            status_code = exc.response.status_code
            reason = ""
            try:
                err_obj = (exc.response.json() or {}).get("error") or {}
                err_status = str(err_obj.get("status") or "").strip()
                err_msg = str(err_obj.get("message") or "").strip()
                combined = f"{err_status}: {err_msg}".strip(": ")
                # Never allow an API key string into error logs or responses
                reason = re.sub(r"AIza[0-9A-Za-z_-]+", "[REDACTED]", combined)[:180]
            except Exception:
                reason = ""
            detail = f"HTTP {status_code}" + (f" · {reason}" if reason else "")
            return f"LLM advisory unavailable ({detail})"
        return f"LLM advisory unavailable ({type(exc).__name__})"

    @staticmethod
    def _call_gemini(prompt: str) -> dict[str, Any]:
        model = settings.gemini_model.strip()
        if not _SAFE_MODEL_RE.match(model):
            raise ValueError("Invalid GEMINI_MODEL identifier.")
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        gen_config: dict[str, Any] = {
            "temperature": 0.2,
            "maxOutputTokens": 1024,
            "responseMimeType": "application/json",
        }
        if "2.5" in model:
            gen_config["thinkingConfig"] = {"thinkingBudget": 0}
        resp = requests.post(
            endpoint,
            headers={
                "x-goog-api-key": settings.gemini_api_key,
                "Content-Type": "application/json",
            },
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": gen_config,
            },
            timeout=settings.gemini_timeout_s,
        )
        resp.raise_for_status()
        payload = resp.json()
        candidates = payload.get("candidates") or []
        if not candidates:
            raise ValueError("Gemini returned empty candidates")
        parts = ((candidates[0].get("content") or {}).get("parts")) or []
        raw_text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
        return OllamaAgronomistAgent._parse_json_safe(raw_text)

    @staticmethod
    def _call_ollama(prompt: str) -> dict[str, Any]:
        resp = requests.post(
            f"{settings.ollama_base_url.rstrip('/')}/api/chat",
            json={
                "model": settings.ollama_model,
                "stream": False,
                "format": "json",
                "keep_alive": "30m",
                "options": {"temperature": 0.2, "num_predict": 240, "num_ctx": 1024},
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=settings.ollama_timeout_s,
        )
        resp.raise_for_status()
        return OllamaAgronomistAgent._parse_json_safe(resp.json()["message"]["content"])

    @staticmethod
    def _parse_json_safe(raw_text: str) -> dict[str, Any]:
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text.strip(), flags=re.MULTILINE)
        data = json.loads(cleaned)
        if not isinstance(data, dict):
            raise ValueError("LLM response was not a JSON object")
        return data
