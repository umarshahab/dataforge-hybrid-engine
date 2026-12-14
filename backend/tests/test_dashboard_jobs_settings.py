from __future__ import annotations

import uuid
from pathlib import Path

from sqlalchemy import create_engine, inspect

from app.database.base import Base
from app.database.migrate import upgrade_to_head


def test_dashboard_empty_state(client):
    s = client.get("/api/dashboard/summary").json()
    assert s["has_data"] is False and s["total_datasets"] == 0 and s["success_rate"] is None
    assert s["recent_datasets"] == [] and s["dataset_growth"] == [] and s["format_distribution"] == []
    a = client.get("/api/dashboard/activity").json()
    assert a == {"recent_jobs": [], "daily_activity": [], "performance": []}


def test_dashboard_reflects_real_activity(client, upload):
    d1 = upload("numeric.csv").json()
    upload("mixed.csv")
    client.post(f"/api/datasets/{d1['id']}/profile")
    client.post(f"/api/datasets/{d1['id']}/clean", json={"operations": [{"type": "drop_columns", "columns": ["nope"]}]})
    s = client.get("/api/dashboard/summary").json()
    assert s["has_data"] and s["total_datasets"] == 2
    assert s["total_storage_bytes"] == sum(d["file_size"] for d in client.get("/api/datasets").json()["items"])
    assert s["total_jobs"] == 4  # 2 uploads + profile + failed clean
    assert s["success_rate"] == 75.0  # 3 completed, 1 failed
    assert s["total_records_processed"] == 12 + 6 + 12  # input rows of completed jobs only
    assert s["format_distribution"] == [{"label": "csv", "count": 2}]
    assert s["dataset_growth"][-1]["cumulative"] == 2
    assert len(s["recent_datasets"]) == 2
    a = client.get("/api/dashboard/activity").json()
    day = a["daily_activity"][-1]
    assert (day["completed"], day["failed"]) == (3, 1)
    assert {p["operation"] for p in a["performance"]} == {"upload", "profile"}
    assert len(a["recent_jobs"]) == 4


def test_jobs_filters_and_errors(client, upload):
    upload("numeric.csv")
    upload("empty.csv")  # fails -> failed upload job
    failed = client.get("/api/jobs", params={"status": "failed"}).json()
    assert failed["total"] == 1 and failed["items"][0]["operation"] == "upload"
    assert failed["items"][0]["error_message"]
    assert client.get("/api/jobs", params={"status": "bogus"}).status_code == 422
    job = client.get("/api/jobs").json()["items"][0]
    assert client.get(f"/api/jobs/{job['id']}").json()["id"] == job["id"]
    assert client.get(f"/api/jobs/{uuid.uuid4()}").status_code == 404


def test_settings_endpoint_has_no_secrets_or_paths(client, upload, settings):
    upload("numeric.csv")
    r = client.get("/api/settings")
    assert r.status_code == 200
    body = r.json()
    assert body["database"]["ok"] is True and body["database_dialect"] == "sqlite"
    assert body["engine_in_use"] == "pandas-reference"
    assert body["rust_engine"]["ok"] is False  # honest: extension is not built yet
    assert body["storage_original_files"] == 1 and body["storage_processed_files"] == 0
    text = r.text
    assert str(settings.upload_dir) not in text and "sqlite:///" not in text and "password" not in text.lower()


def test_unknown_route_uses_error_shape(client):
    r = client.get("/api/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "http_error"


def test_alembic_migration_matches_models(tmp_path: Path):
    url = f"sqlite:///{(tmp_path / 'mig.db').as_posix()}"
    upgrade_to_head(url)
    insp = inspect(create_engine(url))
    migrated = {t: {c["name"] for c in insp.get_columns(t)} for t in insp.get_table_names() if t != "alembic_version"}
    expected = {t.name: {c.name for c in t.columns} for t in Base.metadata.sorted_tables}
    assert migrated == expected
