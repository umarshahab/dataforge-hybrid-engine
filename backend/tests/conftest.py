from __future__ import annotations

import shutil
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.database.base import Base
from app.main import create_app

SAMPLES = Path(__file__).resolve().parents[2] / "data" / "samples"


@pytest.fixture
def samples() -> Path:
    return SAMPLES


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,
        database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
        auto_migrate=False,
        data_upload_dir=tmp_path / "uploads",
        data_processed_dir=tmp_path / "processed",
        data_models_dir=tmp_path / "models",
        max_upload_mb=1,
        debug=True,
    )


@pytest.fixture
def app(settings: Settings):
    application = create_app(settings)
    Base.metadata.create_all(application.state.db_engine)
    return application


@pytest.fixture
def client(app) -> Iterator[TestClient]:
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


@pytest.fixture
def upload(client: TestClient):
    def _upload(name: str = "mixed.csv", content: bytes | None = None, filename: str | None = None):
        data = content if content is not None else (SAMPLES / name).read_bytes()
        return client.post("/api/datasets/upload", files={"file": (filename or name, data, "text/csv")})

    return _upload


@pytest.fixture
def copy_sample(tmp_path: Path):
    def _copy(name: str) -> Path:
        dst = tmp_path / name
        shutil.copy(SAMPLES / name, dst)
        return dst

    return _copy
