"""Centralized configuration for the Field Shift multi-resolution pipeline."""

import os
from pathlib import Path
from pydantic import BaseModel


PROJECT_ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv(env_path: Path) -> None:
    """Populate os.environ from a .env file without overriding set env vars."""
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_dotenv(PROJECT_ROOT / ".env")


class Settings(BaseModel):
    """Typed runtime configuration loaded from environment variables or defaults."""

    database_url: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(PROJECT_ROOT / 'data' / 'db' / 'fieldshift.db').as_posix()}",
    )
    nasa_power_base_url: str = "https://power.larc.nasa.gov/api/temporal/daily/point"
    nasa_power_lag_days: int = int(os.getenv("NASA_POWER_LAG_DAYS", "3"))
    sentinel_stac_url: str = os.getenv(
        "SENTINEL_STAC_URL", "https://earth-search.aws.element84.com/v1"
    )
    sentinel_max_cloud_pct: int = int(os.getenv("SENTINEL_MAX_CLOUD_PCT", "15"))
    sync_interval_minutes: int = int(os.getenv("SYNC_INTERVAL_MINUTES", "360"))

    ollama_base_url: str = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "gemma3:4b")
    ollama_timeout_s: int = int(os.getenv("OLLAMA_TIMEOUT_S", "75"))

    legacy_zone1_csv_dir: Path = Path(
        os.getenv(
            "LEGACY_ZONE1_CSV_DIR",
            r"C:\Users\devan\Downloads\ZONE1_SEPARATE_DISTRICTS_FULL",
        )
    )
    legacy_meerut_csv: Path = Path(
        os.getenv(
            "LEGACY_MEERUT_CSV",
            r"C:\Users\devan\Downloads\MEERUT_COMPLETE_DISTRICT_AGRICULTURAL_CENSUS_NASA_5YEARS.csv",
        )
    )

    farmers_registry_path: Path = PROJECT_ROOT / "config" / "zone1_farmers_registry.json"
    crop_kb_path: Path = PROJECT_ROOT / "config" / "crop_rotation_kb.json"


settings = Settings()

