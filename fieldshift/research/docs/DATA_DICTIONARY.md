# Research Data Dictionary & Satellite-vs-Ground Integrity Statement

## 1. Biophysical Variables & Equations

| Variable | Source / Derivation | Units | Plain-Language Agronomic Meaning |
| :--- | :--- | :--- | :--- |
| `nasa_temp_max_C`, `nasa_temp_min_C` | NASA POWER (`T2M_MAX`, `T2M_MIN`) | °C | Daily heat shock (`>=35°C` harms wheat grain-filling) and frost risk (`<=4°C`). |
| `vapor_pressure_deficit_vpd_kpa` | $e_s(T)(1 - RH/100)$ | kPa | Atmospheric "thirst." Above `2.0 kPa`, crop stomata close, halting photosynthesis. |
| `gdd_wheat_base5` | $\max(0, \frac{T_{\max}+T_{\min}}{2} - 5)$ | °C-days | Cumulative thermal time driving crop growth stages. |
| `nasa_rootzone_soil_moisture_0_100cm` | NASA MERRA-2 (`GWETROOT`) | 0–1 fraction | Relative moisture across the top 1 meter of root soil. |
| `plant_available_water_paw_fraction` | Normalized between $\theta_{wp}=0.15$ and $\theta_{fc}=0.85$ | 0–1 fraction | Water actually extractable by roots before wilting begins. |
| `crop_water_stress_index_cwsi` | $1 - \text{PAW}$ | 0–1 index | Irrigation urgency indicator (`>0.65` indicates acute water stress). |
| `ndvi_10m` | Sentinel-2 L2A: $(B08 - B04)/(B08 + B04)$ | -1 to +1 | Canopy greenness & density at true 10-meter parcel resolution. |
| `ndwi_10m` | Sentinel-2 L2A: $(B08 - B11)/(B08 + B11)$ | -1 to +1 | Leaf canopy water content / surface wetness inside the farm. |
| `bsi_10m` (Bare Soil Index) | $\frac{(B11+B04)-(B08+B02)}{(B11+B04)+(B08+B02)}$ | -1 to +1 | Peaks when soil is freshly plowed/tilled during field preparation. |
| `elevation_m` | NASA SRTM / Copernicus DEM 30m | meters | Parcel micro-topography determining runoff, slope, and waterlogging pockets. |

---

## 2. Satellite Observations vs. Ground Measurements (Peer-Review Caveat)

In alignment with the NASA Space Apps *Field Shift* guidelines:
1. **Macro Reanalysis vs. Field Microclimate:** NASA POWER / MERRA-2 operates on a $0.5^\circ \times 0.625^\circ$ grid (~50 km). It accurately captures regional heatwaves, monsoon trends, and multi-year soil moisture anomalies, **not** localized rainfall differences between two neighboring villages.
2. **Optical Resolution:** Sentinel-2 L2A provides true $10\text{ m}$ spatial pixels suitable for diagnosing intra-parcel variability (e.g., waterlogged corners vs. dry ridges), provided cloud-contaminated pixels (`SCL` mask) are excluded.
3. **Why Ground Context Matters:** Remote sensing cannot directly measure subsurface NPK nutrients, exact borewell pump depth, or cultivar choice. Fusing satellite indicators with local soil texture, farmer boundary input, and regional crop calendars maximizes actionable decision accuracy.
