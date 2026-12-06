# FieldShift — Adapting Farms with NASA Data

Farmer-friendly multi-language web platform and Zone 1 agricultural intelligence backend built for the **2026 NASA International Space Apps Challenge**: [Adapting Farms with NASA Data](https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/).

## Features
- **Login-First Farmer Onboarding (`#login`)**: Supports **English**, **हिन्दी**, **ਪੰਜਾਬੀ**, and **मराठी**, with simple 3-step guidance, district/village selection across all **11 Zone 1 cities and 245 agricultural areas**, farm size, irrigation source, and seasonal priority selection.
- **Simple Farmer-Readable Main Site**: Built with React Bits UI components (`CardNav`, `GlideSelect`, `BlurText`, `ShinyText`, `Magnet`, `SpotlightCard`, `TiltedCard`, `CountUp`) and plain-language farm & weather metrics.
- **Live FastAPI Multi-Agent Backend (`fieldshift/`)**: Connects to `NASA POWER`, `Open-Meteo` 14-day forecast, `Copernicus DEM`, `ISRIC SoilGrids`, `Sentinel-2 10m` (`NDVI`/`BSI`/`NDWI`), Random Forest / Decision Tree stress diagnosis, empirical crop-rotation ranking, and `GDACS`/`NASA EONET` hazard checks.

---

## How to Run (Both Backend + Frontend)

### 1. Start the Backend (Terminal 1)
Requires **Python 3.11+**.
```bash
cd fieldshift
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python -m uvicorn phase2_backend.monitor_app:app --host 127.0.0.1 --port 8000
```
*(Optional)* For live LLM summaries, run `ollama pull gemma3:4b && ollama serve` (otherwise the backend automatically uses its built-in deterministic advisory fallback).

### 2. Start the Frontend (Terminal 2)
Requires **Node.js 18+**.
```bash
npm install
npm run dev
```
Open **`http://127.0.0.1:5173`** in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.
