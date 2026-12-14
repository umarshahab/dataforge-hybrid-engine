"""Application configuration, read from environment / `.env` via pydantic-settings."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "DataForge"
    app_version: str = "0.1.0"
    app_env: str = "development"
    debug: bool = False
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    log_level: str = "INFO"

    # Empty => local SQLite fallback (development only). Use PostgreSQL otherwise.
    database_url: str = ""
    auto_migrate: bool = True

    data_upload_dir: Path = Path("data/uploads")
    data_processed_dir: Path = Path("data/processed")
    data_models_dir: Path = Path("data/models")
    max_upload_mb: int = Field(100, ge=1, le=2048)

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # ---- derived values -------------------------------------------------
    @staticmethod
    def _resolve(path: Path) -> Path:
        return path if path.is_absolute() else (PROJECT_ROOT / path).resolve()

    @property
    def upload_dir(self) -> Path:
        return self._resolve(self.data_upload_dir)

    @property
    def processed_dir(self) -> Path:
        return self._resolve(self.data_processed_dir)

    @property
    def models_dir(self) -> Path:
        return self._resolve(self.data_models_dir)

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def effective_database_url(self) -> str:
        url = self.database_url.strip()
        if not url:
            return f"sqlite:///{(PROJECT_ROOT / 'data' / 'dataforge.db').as_posix()}"
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url

    @property
    def is_sqlite(self) -> bool:
        return self.effective_database_url.startswith("sqlite")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
