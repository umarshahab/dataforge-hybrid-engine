from __future__ import annotations

import platform
import sys

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.timeutils import utcnow
from app.services.engine import rust_engine_status
from app.services.engine.base import DataEngine
from app.storage.file_storage import FileStorage


class SettingsService:
    def __init__(self, db: Session, settings: Settings, storage: FileStorage, engine: DataEngine) -> None:
        self.db, self.settings, self.storage, self.engine = db, settings, storage, engine

    def info(self) -> dict:
        s = self.settings
        try:
            self.db.execute(text("SELECT 1"))
            db_ok = True
            if s.is_sqlite:
                db_detail = "Connected (local SQLite fallback - set DATABASE_URL to use PostgreSQL)."
            else:
                db_detail = "Connected."
        except Exception:  # noqa: BLE001 - never leak driver messages (may contain credentials)
            db_ok, db_detail = False, "Database connection failed."
        rust = rust_engine_status()
        o_files, o_bytes = self.storage.stats("original")
        p_files, p_bytes = self.storage.stats("processed")
        return {
            "app_name": s.app_name,
            "app_version": s.app_version,
            "environment": s.app_env,
            "debug": s.debug,
            "python_version": sys.version.split()[0],
            "platform": platform.platform(),
            "max_upload_mb": s.max_upload_mb,
            "api": {"ok": True, "detail": "API is running."},
            "database": {"ok": db_ok, "detail": db_detail},
            "database_dialect": s.effective_database_url.split(":", 1)[0].split("+")[0],
            "engine_in_use": self.engine.name,
            "rust_engine": {"ok": rust["available"], "detail": rust["detail"]},
            "rust_engine_version": rust["version"],
            "storage_original_files": o_files,
            "storage_processed_files": p_files,
            "storage_original_bytes": o_bytes,
            "storage_processed_bytes": p_bytes,
            "server_time": utcnow(),
        }
