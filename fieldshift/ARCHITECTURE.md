# Technical Architecture Specification (3-Phase Pipeline)

## 1. Resolution Strategy: Why Two Data Tiers Are Required

| Layer | Data Source | Native Resolution | Refresh Latency | Role in System |
| :--- | :--- | :--- | :--- | :--- |
| **Intra-Farm Spatial Heatmap** | ESA Copernicus Sentinel-2 L2A (STAC COG) | **10 m – 20 m** | ~5 days | True within-parcel pixels (`NDVI`, `NDWI`, `BSI` bare-soil tillage) |
| **Micro-Topography** | SRTM / Copernicus GLO-30 DEM | **30 m** | Static | 3D terrain elevation mesh, slope, waterlogging depressions |
| **Soil Physics Baseline** | ISRIC SoilGrids v2.0 | **250 m** | Static | Clay/Sand %, Soil Organic Carbon (SOC), pH |
| **Daily Climate & Moisture** | NASA POWER (MERRA-2 / CERES) | **0.5° × 0.625°** | 2–3 days (meteo), 5–7 days (solar) | 5-year historical baseline, GDD, frost/heat shocks, `GWETROOT` |
| **Live Latency Bridge** | Open-Meteo / Station Forecast | Point / ~9 km | Real-time (T-2d..T+7d) | Fills NASA POWER's trailing 2–3 day lag |

---

## 2. Database Entity Schema (`phase2_backend/models.py`)

```text
farmers (1) ───────< (N) farm_parcels
                           ├──< daily_telemetry       (parcel_id, date PK | weather, soil wetness, VPD, CWSI, frost)
                           ├──< parcel_heatmaps       (parcel_id, scene_date, layer_type | 2D JSON/float matrix)
                           └──< rotation_assessments  (parcel_id, evaluated_at, priority_profile, ranked_json)

sync_agent_logs (run_id, started_at, completed_at, source, records_inserted, status, error_detail)
```

---

## 3. Autonomous Sync Agent Loop (`phase2_backend/sync_agent.py`)

1. Inspect `MAX(date)` in `daily_telemetry` per active parcel.
2. Fetch incremental NASA POWER window `[last_date - 2 days .. today - 3 days]` (overlap refreshes provisional days).
3. Fetch Open-Meteo bridge `[today - 2 days .. today + 7 days]` for immediate frost/heat alerts.
4. Query Element84 STAC (`sentinel-2-l2a`, cloud cover < 15%) for scenes newer than `MAX(scene_date)` in `parcel_heatmaps`.
5. Compute biophysical indices (`VPD`, `PAW`, `CWSI`, `NDVI`, `BSI`, `NDWI`) and detect field-prep transitions (`BSI` spike + `NDVI < 0.25`).
6. Commit transactionally and record metrics to `sync_agent_logs`.
