"""Relational database schema for parcels, telemetry, spatial heatmaps, and agent logs."""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from phase2_backend.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class FarmParcel(Base):
    """Registered Zone 1 agricultural area with centroid, bbox, and verified soil profile."""

    __tablename__ = "farm_parcels"

    farmer_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farmer_name: Mapped[str] = mapped_column(String(120))
    district: Mapped[str] = mapped_column(String(80))
    tehsil: Mapped[str] = mapped_column(String(80))
    block: Mapped[str] = mapped_column(String(80))
    cluster_id: Mapped[str] = mapped_column(String(32))
    parcel_name: Mapped[str] = mapped_column(String(160))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    bbox_json: Mapped[str] = mapped_column(Text)
    area_hectares: Mapped[float] = mapped_column(Float)
    soil_texture: Mapped[str] = mapped_column(String(64))
    current_rotation: Mapped[str] = mapped_column(String(160))
    priority_default: Mapped[str] = mapped_column(String(48))
    soilgrids_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class DailyTelemetry(Base):
    """Daily macro climate, soil wetness, flux, and biophysical stress series per parcel."""

    __tablename__ = "daily_telemetry"
    __table_args__ = (UniqueConstraint("farmer_id", "date", name="uq_farmer_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farm_parcels.farmer_id"), index=True)
    date: Mapped[str] = mapped_column(String(16), index=True)
    source: Mapped[str] = mapped_column(String(40))  # nasa_nrt | live_forecast
    temp_max_c: Mapped[float] = mapped_column(Float)
    temp_min_c: Mapped[float] = mapped_column(Float)
    temp_mean_c: Mapped[float] = mapped_column(Float)
    rainfall_mm: Mapped[float] = mapped_column(Float, default=0.0)
    relative_humidity_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    solar_irradiance_mj: Mapped[float | None] = mapped_column(Float, nullable=True)
    wind_speed_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    wind_gusts_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    weather_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    et0_fao_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    surface_wetness: Mapped[float | None] = mapped_column(Float, nullable=True)
    rootzone_wetness: Mapped[float | None] = mapped_column(Float, nullable=True)
    et_flux: Mapped[float | None] = mapped_column(Float, nullable=True)
    vpd_kpa: Mapped[float] = mapped_column(Float)
    gdd_base5: Mapped[float] = mapped_column(Float)
    cwsi: Mapped[float | None] = mapped_column(Float, nullable=True)
    heat_stress_flag: Mapped[bool] = mapped_column(Boolean, default=False)
    frost_risk_flag: Mapped[bool] = mapped_column(Boolean, default=False)


class ParcelHeatmap(Base):
    """Latest EPSG:3857-aligned 10m Sentinel-2 spectral matrices + 30m DEM elevation array."""

    __tablename__ = "parcel_heatmaps"
    __table_args__ = (UniqueConstraint("farmer_id", "scene_id", name="uq_farmer_scene"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farm_parcels.farmer_id"), index=True)
    scene_id: Mapped[str] = mapped_column(String(100))
    scene_datetime: Mapped[str] = mapped_column(String(48))
    grid_shape_json: Mapped[str] = mapped_column(Text)
    summary_json: Mapped[str] = mapped_column(Text)
    grids_json: Mapped[str] = mapped_column(Text)
    elevation_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class WorkflowRun(Base):
    """Audit log & persisted multi-agent predictions/rotations/main audit/AI advisory."""

    __tablename__ = "workflow_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farm_parcels.farmer_id"), index=True)
    trigger_type: Mapped[str] = mapped_column(String(32))  # manual | scheduled
    priority: Mapped[str] = mapped_column(String(48))
    status: Mapped[str] = mapped_column(String(32))
    started_utc: Mapped[str] = mapped_column(String(48))
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    prediction_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    rotations_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    ai_advice_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    main_audit_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    node_states_json: Mapped[str | None] = mapped_column(Text, nullable=True)
