"""SQLAlchemy database engine, WAL concurrency pragma, and non-destructive schema migrations."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from config.settings import PROJECT_ROOT, settings


class Base(DeclarativeBase):
    """Declarative base for all Field Shift ORM tables."""


def _ensure_sqlite_dir(db_url: str) -> None:
    if db_url.startswith("sqlite:///"):
        raw_path = db_url.replace("sqlite:///", "", 1)
        db_file = (PROJECT_ROOT / raw_path) if not raw_path.startswith("/") and ":" not in raw_path else raw_path
        Path(db_file).parent.mkdir(parents=True, exist_ok=True)


_ensure_sqlite_dir(settings.database_url)

_connect_args = {"check_same_thread": False, "timeout": 15} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=_connect_args, future=True)

if settings.database_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA busy_timeout=5000;")
        cursor.execute("PRAGMA synchronous=NORMAL;")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def _migrate_sqlite_columns() -> None:
    """Safely add new telemetry/audit columns on existing fieldshift.db without dropping data."""
    if not settings.database_url.startswith("sqlite"):
        return
    needed = {
        "daily_telemetry": {
            "wind_speed_ms": "FLOAT",
            "wind_gusts_kmh": "FLOAT",
            "weather_code": "INTEGER",
            "et0_fao_mm": "FLOAT",
            "surface_wetness": "FLOAT",
            "et_flux": "FLOAT",
        },
        "workflow_runs": {
            "main_audit_json": "TEXT",
        },
    }
    with engine.begin() as conn:
        for table_name, cols in needed.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_type in cols.items():
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))


def init_db() -> None:
    """Create tables and run idempotent column migrations."""
    import phase2_backend.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _migrate_sqlite_columns()


def get_db_session() -> Session:
    """Return a newly opened SQLAlchemy Session."""
    return SessionLocal()
