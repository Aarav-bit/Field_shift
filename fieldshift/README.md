# Field Shift — Multi-Agent Zone 1 Agricultural Intelligence Platform

A multi-resolution, DB-first agricultural monitoring, biophysical stress diagnosis, high-severity disaster watch, and empirical crop rotation platform covering all **11 cities and 245 agricultural areas** of Zone 1 (Western Uttar Pradesh, India).

---

## Architecture Overview

```text
                             ┌──────────────────────────────────────────────┐
                             │                 Main Agent                   │
                             │ (Error Audit • Anomalies • High-Severity     │
                             │  GDACS/EONET Cyclones & 14d Storm Radar)     │
                             └──────┬───────────────┬───────────────┬───────┘
                                    │               │               │
┌───────┐     ┌─────────────┐  new  ▼    ┌──────┐   ▼    ┌──────────▼─┐     ┌───────────▼──────────┐     ┌────────┐
│ Start │ ──► │ AI Agent 1  │ ◄────────► │  DB  │ ─────► │ AI Agent 2 │ ──► │      AI Agent 3      │ ──► │ Output │
└───────┘     │ 5 Essential │  delta     │Zone 1│        │Refining +  │     │ Rotation + Climate + │     │ Brief  │
              │URL Fetchers │  only      │SQLite│        │RF/DT Model │     │ Disasters (Ollama)   │     └────────┘
              └──────┬──────┘            └──────┘        └────────────┘     └──────────────────────┘
                     │
       ┌─────────────┼─────────────┬─────────────┬─────────────┐
       ▼             ▼             ▼             ▼             ▼
  NASA POWER    Open-Meteo   Copernicus DEM  ISRIC Soil    Sentinel-2 10m
  (Climate/     (14d Storms   (30m Slope &    Grids 250m   (EPSG:3857 NDVI,
   MERRA-2)      & ET0 Gap)    Elevation)    (Clay/SOC/pH)  BSI, NDWI, RGB)
```

### Pipeline Stages
1. **`AI Agent 1` (`phase1_ingest/`)** — Executes 5 essential fetchers concurrently with bounded retries (zero synthetic fallbacks):
   - **NASA POWER AG/MERRA-2:** Daily temperature, precipitation, RH, wind speed, ET flux, and surface/root-zone soil wetness.
   - **Open-Meteo Bridge:** Eliminates NASA's trailing lag + supplies 14-day FAO ET₀, wind gusts, and severe WMO weather codes.
   - **Copernicus DEM (30m):** 8×8 parcel micro-topography elevation and drainage relief.
   - **ISRIC SoilGrids v2.0 (250m):** Verified clay, sand, silt, organic carbon (SOC), and pH baseline.
   - **Copernicus Sentinel-2 L2A STAC (10m):** Streams COGs warped pixel-for-pixel into **Web Mercator (`EPSG:3857`)** with cloud masking (`SCL`), computing `NDVI`, `NDWI`, `BSI`, and same-overpass True Color RGB.
2. **DB Synchronization (`phase2_backend/delta_sync.py`, `data/db/fieldshift.db`)** — SQLite (`WAL` mode) stores all `245` Zone 1 parcels and telemetry; runs check DB timestamps and scene IDs first and only ingest missing/mismatched intervals.
3. **`AI Agent 2` (`phase2_backend/prediction_agent.py`)** — Refines missing CERES solar lag from Open-Meteo radiation, runs the trained `RandomForestClassifier` + `DecisionTreeClassifier` (`artifacts/`), extracts plain-English threshold reasons, computes 5-year anomalies, and analyzes intra-field NW/NE/SW/SE quadrants.
4. **`Main Agent` (`phase2_backend/main_agent.py`)** — Audits all pipeline outputs/errors/outliers and cross-verifies active (`<=72h`) high-severity cyclones/floods/storms across **GDACS**, **NASA EONET v3**, and 14-day local severe weather.
5. **`AI Agent 3` (`phase2_backend/rotation_engine.py`, `phase2_backend/ollama_advisor.py`)** — Dynamically ranks 4 Zone 1 rotations using research-backed priority selection (`save_water`, `soil_n2`, `pest_break`, `cash_income`) on the 11-district empirical scorecard and synthesizes farmer action checklists via local **Ollama (`gemma3:4b`)**.

---

## Verified Model & System Accuracy

Evaluated on **230,125 real Zone 1 daily records** across all 11 districts (`2021–2024` train: `144,625` rows | `2025–2026` unseen future test: `85,500` rows):

- **Random Forest (`n=100, max_depth=10`):** **`92.88%`** future test accuracy (`92.86%` weighted F1; `100.00%` precision/recall on *Extreme Heat & Soil Moisture Deficit* & *High Temperature (>35C)*; `99.95% / 99.99%` on *Root-Zone Soil Drought*).
- **Decision Tree (`max_depth=7` Explainer):** **`89.73%`** future test accuracy.
- **Serving Parity (`PredictionAgent.predict()` vs raw RF across 1,000 stratified test rows):** **`100.00%`**.
- **Geometry & Formula Parity:** `0.00000000` `EPSG:3857` aspect ratio mismatch vs. Esri aerial tiles; `< 0.0005` residual across VPD/GDD/CWSI biophysical calculations.

---

## Repository Structure

```text
fieldshift/
├── artifacts/                  # Trained RF/DT models, features, 5yr baselines & rotation scorecard
├── config/                     # Settings (.env loader) & 245-area Zone 1 registry
├── data/
│   └── db/fieldshift.db        # Pre-seeded SQLite Zone 1 database (245 parcels, 10,535+ telemetry rows)
├── phase1_ingest/              # NASA POWER, Open-Meteo, DEM, SoilGrids & EPSG:3857 Sentinel-2 clients
├── phase2_backend/             # FastAPI app, SQLAlchemy models, delta sync, Main/2/3 Agents & Ollama
├── phase3_frontend/
│   └── monitor.html            # Live n8n-style workflow canvas & EPSG:3857 spatial inspector
├── research/docs/              # Biophysical equations & resolution dictionary
├── tests/                      # Automated unit, parity & integration test suite (14 tests)
├── ARCHITECTURE.md
├── pyproject.toml
├── requirements.txt
└── README.md
```

---

## Commands to Run

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Devansh7006/fieldshift.git
cd fieldshift
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure Environment & Start Local Ollama (`gemma3:4b`)
```bash
cp .env.example .env
ollama pull gemma3:4b
ollama serve
```

### 3. Verify Database & Run All Automated Tests
The repository already includes the populated **`data/db/fieldshift.db`** (`245` Zone 1 parcels & daily telemetry) and trained **`artifacts/`**.
```bash
# Run full unit, scientific parity & API test suite
pytest -v
```

*(Optional)* Refresh till-date Zone 1 climate telemetry in SQLite or retrain ML artifacts from local census CSVs:
```bash
python -m phase2_backend.seed_zone1_db
python -m phase2_backend.build_artifacts
```

### 4. Start the Workflow Server & Web Interface
```bash
python -m uvicorn phase2_backend.monitor_app:app --host 127.0.0.1 --port 8000
```
Open **`http://127.0.0.1:8000`** in your browser:
- Select **City** → **Area** from the bottom dock and click **Execute workflow**.
- Click any node (**`Main Agent`**, **`AI Agent 1`**, **`Sentinel-2 10m`**, **`DB`**, **`AI Agent 2`**, **`AI Agent 3`**) to inspect live pixel overlays (`NDVI`, `BSI`, `NDWI`, `Same-Day S2 RGB`, `Esri Aerial`), ML rules, hazard verification, and crop rotation trade-offs.

### 5. Useful Backend API Endpoints
```bash
curl http://127.0.0.1:8000/api/health
curl http://127.0.0.1:8000/api/zone1/cities
curl "http://127.0.0.1:8000/api/zones?city=Meerut"
curl -X POST "http://127.0.0.1:8000/api/workflow/run?farmer_id=FRM_MRT_DAURALA_01"
```
