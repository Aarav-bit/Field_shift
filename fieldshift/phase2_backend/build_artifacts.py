"""Build trained RF/DT stress models, 5-year district baselines, and Zone 1 rotation scorecard."""

from __future__ import annotations

import json
import os
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier

from config.settings import PROJECT_ROOT

ARTIFACTS_DIR = PROJECT_ROOT / "artifacts"
MEERUT_CSV = Path(r"C:\Users\devan\Downloads\MEERUT_COMPLETE_DISTRICT_AGRICULTURAL_CENSUS_NASA_5YEARS.csv")
ZONE1_CSV = Path(r"C:\Users\devan\Downloads\ZONE1_WESTERN_UP_COMPLETE_AGRICULTURAL_NASA_5YEARS.csv")

MODEL_FEATURE_COLUMNS = [
    "year",
    "month",
    "nasa_temp_max_C",
    "nasa_temp_min_C",
    "nasa_temp_mean_C",
    "gdd_wheat_base5",
    "terminal_heat_stress_ge_35C",
    "extreme_heatwave_ge_40C",
    "vapor_pressure_deficit_vpd_kpa",
    "nasa_solar_irradiance_MJ",
    "nasa_rainfall_mm",
    "nasa_relative_humidity_pct",
    "nasa_wind_speed_ms",
    "nasa_surface_soil_moisture_0_5cm",
    "nasa_rootzone_soil_moisture_0_100cm",
    "nasa_evapotranspiration_flux_MJ",
    "soil_texture_class",
    "crop_season",
    "dominant_crop_system",
    "vegetation_stress_driver_dominant",
]


def build_all_artifacts(
    meerut_csv: Path = MEERUT_CSV,
    zone1_csv: Path = ZONE1_CSV,
    out_dir: Path = ARTIFACTS_DIR,
) -> dict[str, float | int]:
    """Train DT/RF stress models on real 2021-2024 data, validate on 2025-2026, and export artifacts."""
    if not meerut_csv.exists() or not zone1_csv.exists():
        raise FileNotFoundError(
            f"Missing required real 5-year datasets: {meerut_csv} / {zone1_csv}"
        )

    os.makedirs(out_dir, exist_ok=True)
    df_z = pd.read_csv(zone1_csv)
    df_m = pd.read_csv(meerut_csv, usecols=list(df_z.columns))
    df_master = pd.concat([df_m, df_z], ignore_index=True)

    df_model = df_master[MODEL_FEATURE_COLUMNS].copy()
    X = df_model.drop(columns=["year", "vegetation_stress_driver_dominant"])
    X = pd.get_dummies(
        X,
        columns=["soil_texture_class", "crop_season", "dominant_crop_system"],
        drop_first=True,
    )
    y = df_model["vegetation_stress_driver_dominant"]

    train_mask = df_model["year"] <= 2024
    test_mask = df_model["year"] >= 2025

    X_train, y_train = X[train_mask], y[train_mask]
    X_test, y_test = X[test_mask], y[test_mask]

    dt_model = DecisionTreeClassifier(max_depth=7, random_state=42).fit(X_train, y_train)
    rf_model = RandomForestClassifier(
        n_estimators=100, max_depth=10, random_state=42, n_jobs=-1
    ).fit(X_train, y_train)

    metrics: dict[str, float | int] = {
        "train_rows_2021_2024": int(len(X_train)),
        "test_rows_2025_2026": int(len(X_test)),
        "total_districts": int(df_master["district"].nunique()),
        "total_clusters": int(df_master["farm_cluster_id"].nunique()),
        "dt_train_acc": round(float(dt_model.score(X_train, y_train)), 4),
        "dt_future_test_acc": round(float(dt_model.score(X_test, y_test)), 4),
        "rf_train_acc": round(float(rf_model.score(X_train, y_train)), 4),
        "rf_future_test_acc": round(float(rf_model.score(X_test, y_test)), 4),
    }

    joblib.dump(dt_model, out_dir / "dt_stress_model.pkl")
    joblib.dump(rf_model, out_dir / "rf_stress_model.pkl")
    joblib.dump(list(X.columns), out_dir / "model_features.pkl")

    # 5-year district|month empirical baselines for NDVI anomaly & sensor lag reference
    num_cols = [
        "nasa_temp_max_C",
        "nasa_temp_min_C",
        "nasa_temp_mean_C",
        "gdd_wheat_base5",
        "terminal_heat_stress_ge_35C",
        "extreme_heatwave_ge_40C",
        "vapor_pressure_deficit_vpd_kpa",
        "nasa_solar_irradiance_MJ",
        "nasa_rainfall_mm",
        "nasa_relative_humidity_pct",
        "nasa_wind_speed_ms",
        "nasa_surface_soil_moisture_0_5cm",
        "nasa_rootzone_soil_moisture_0_100cm",
        "nasa_evapotranspiration_flux_MJ",
        "nasa_modis_ndvi_250m",
        "crop_water_stress_index_cwsi",
    ]
    baselines: dict[str, dict] = {}
    for (dist, month_val), grp in df_master.groupby(["district", "month"]):
        key = f"{dist}|{int(month_val)}"
        row = grp[num_cols].mean().round(4).to_dict()
        row["crop_season"] = str(grp["crop_season"].mode()[0])
        baselines[key] = row

    (out_dir / "district_month_baselines.json").write_text(
        json.dumps(baselines, indent=2), encoding="utf-8"
    )

    # 11-district empirical crop rotation scorecard
    scorecard_df = (
        df_master.groupby("dominant_crop_system")
        .agg(
            total_records=("date", "count"),
            districts_count=("district", "nunique"),
            districts=("district", lambda s: sorted(s.unique().tolist())),
            soils=("soil_texture_class", lambda s: sorted(s.unique().tolist())),
            avg_ndvi=("nasa_modis_ndvi_250m", "mean"),
            avg_vci_pct=("vegetation_condition_index_vci_pct", "mean"),
            avg_cwsi=("crop_water_stress_index_cwsi", "mean"),
            avg_root_moisture=("nasa_rootzone_soil_moisture_0_100cm", "mean"),
            avg_et_demand=("nasa_evapotranspiration_flux_MJ", "mean"),
            healthy_days_pct=(
                "vegetation_health_status",
                lambda s: s.str.contains("Optimal Vigorous Growth|Healthy", case=False, na=False).mean()
                * 100.0,
            ),
            drought_days_pct=(
                "vegetation_stress_driver_dominant",
                lambda s: s.str.contains("Drought", case=False, na=False).mean() * 100.0,
            ),
        )
        .reset_index()
    )

    scorecard_records = json.loads(scorecard_df.round(4).to_json(orient="records"))
    (out_dir / "rotation_scorecard.json").write_text(
        json.dumps({"metrics": metrics, "rotations": scorecard_records}, indent=2),
        encoding="utf-8",
    )
    return metrics


if __name__ == "__main__":
    print(json.dumps(build_all_artifacts(), indent=2))
