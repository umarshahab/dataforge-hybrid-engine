from __future__ import annotations

import uuid


def clean(client, ds_id, ops, **extra):
    return client.post(f"/api/datasets/{ds_id}/clean", json={"operations": ops, **extra})


def test_profile_flow(client, upload):
    ds = upload("missing_values.csv").json()
    assert client.get(f"/api/datasets/{ds['id']}/profile").status_code == 404  # not profiled yet
    r = client.post(f"/api/datasets/{ds['id']}/profile")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["overview"]["rows"] == 7 and body["overview"]["missing_cells"] == 8
    assert body["engine"] == "pandas-reference"
    assert {c["name"] for c in body["columns"]} == {"id", "name", "age", "city", "score"}
    assert client.get(f"/api/datasets/{ds['id']}/profile").json()["overview"] == body["overview"]
    detail = client.get(f"/api/datasets/{ds['id']}").json()
    assert detail["status"] == "profiled" and detail["profiled_at"] is not None
    job = client.get("/api/jobs", params={"operation": "profile"}).json()["items"][0]
    assert job["status"] == "completed" and job["input_rows"] == 7 and job["duration_ms"] >= 0


def test_profile_unknown_dataset(client):
    assert client.post(f"/api/datasets/{uuid.uuid4()}/profile").status_code == 404


def test_statistics_endpoint(client, upload):
    ds = upload("mixed.csv").json()
    r = client.get(f"/api/datasets/{ds['id']}/statistics")  # profiles on demand
    assert r.status_code == 200
    body = r.json()
    assert {c["column"] for c in body["numeric_columns"]} == {"id", "age", "salary"}
    assert set(body["non_numeric_columns"]) == {"name", "active", "joined"}
    age = next(c for c in body["numeric_columns"] if c["column"] == "age")
    assert age["min"] == 23 and age["max"] == 52 and age["count"] == 6


def test_clean_dry_run_has_no_side_effects(client, upload, settings):
    ds = upload("duplicates.csv").json()
    r = clean(client, ds["id"], [{"type": "remove_duplicates"}], dry_run=True)
    assert r.status_code == 200
    body = r.json()
    assert body["dry_run"] is True and body["dataset"] is None and body["job_id"] is None
    assert body["report"]["rows_removed"] == 3 and len(body["sample"]["rows"]) == 4
    assert client.get("/api/datasets").json()["total"] == 1
    assert list(settings.processed_dir.glob("*")) == []
    assert client.get("/api/jobs", params={"operation": "clean"}).json()["total"] == 0


def test_clean_execute_creates_new_dataset_and_history(client, upload, settings, samples):
    ds = upload("duplicates.csv").json()
    r = clean(client, ds["id"], [{"type": "remove_duplicates"}, {"type": "normalize_column_names"}])
    assert r.status_code == 200, r.text
    body = r.json()
    new = body["dataset"]
    assert new["kind"] == "processed" and new["parent_id"] == ds["id"] and new["row_count"] == 4
    assert new["original_filename"] == "duplicates_cleaned.csv"
    assert body["before"]["duplicate_rows"] == 3 and body["after"]["duplicate_rows"] == 0
    # original untouched; new file lives in processed dir
    assert (samples / "duplicates.csv").read_bytes() == next(settings.upload_dir.glob("*.csv")).read_bytes()
    assert len(list(settings.processed_dir.glob("*.csv"))) == 1
    # new dataset is a first-class dataset
    prev = client.get(f"/api/datasets/{new['id']}/preview").json()
    assert prev["total_rows"] == 4
    assert [c["dtype"] for c in client.get(f"/api/datasets/{new['id']}").json()["columns"]] == [
        "integer", "string", "string"
    ]  # fmt: skip
    # history visible from both sides
    for side in (ds["id"], new["id"]):
        hist = client.get(f"/api/datasets/{side}/cleaning-history").json()
        assert len(hist) == 1
        assert hist[0]["rows_before"] == 7 and hist[0]["rows_after"] == 4
        assert hist[0]["source_dataset_id"] == ds["id"] and hist[0]["result_dataset_id"] == new["id"]
        assert [o["type"] for o in hist[0]["operations"]] == ["remove_duplicates", "normalize_column_names"]
    job = client.get(f"/api/jobs/{body['job_id']}").json()
    assert job["status"] == "completed" and job["input_rows"] == 7 and job["output_rows"] == 4
    assert client.get("/api/datasets", params={"kind": "processed"}).json()["total"] == 1


def test_clean_custom_output_name(client, upload):
    ds = upload("duplicates.csv").json()
    r = clean(client, ds["id"], [{"type": "remove_duplicates"}], output_name="../evil")
    assert r.json()["dataset"]["original_filename"] == "evil.csv"


def test_clean_failure_leaves_no_artifacts_and_records_failed_job(client, upload, settings):
    ds = upload("mixed.csv").json()
    r = clean(client, ds["id"], [{"type": "drop_columns", "columns": ["nope"]}])
    assert r.status_code == 422 and "not found" in r.json()["error"]["message"]
    assert list(settings.processed_dir.glob("*")) == []
    assert client.get("/api/datasets").json()["total"] == 1
    job = client.get("/api/jobs", params={"operation": "clean"}).json()["items"][0]
    assert job["status"] == "failed" and "not found" in job["error_message"]
    assert client.get(f"/api/datasets/{ds['id']}/cleaning-history").json() == []


def test_clean_request_validation(client, upload):
    ds = upload("mixed.csv").json()
    assert clean(client, ds["id"], []).status_code == 422
    assert clean(client, ds["id"], [{"type": "explode"}]).status_code == 422
    assert clean(client, ds["id"], [{"type": "handle_missing", "strategy": "bogus"}]).status_code == 422
    assert clean(client, ds["id"], [{"type": "drop_columns", "columns": ["a"], "extra": 1}]).status_code == 422
    r = clean(client, ds["id"], [{"type": "handle_missing", "strategy": "constant"}])
    assert r.status_code == 422 and "requires a value" in r.json()["error"]["message"]


def test_clean_a_cleaned_dataset_chains(client, upload):
    ds = upload("missing_values.csv").json()
    first = clean(client, ds["id"], [{"type": "handle_missing", "strategy": "drop_rows"}])
    assert first.status_code == 422 or first.status_code == 200
    first = clean(client, ds["id"], [{"type": "trim_whitespace"}]).json()["dataset"]
    second = clean(client, first["id"], [{"type": "handle_missing", "strategy": "constant", "value": "0"}])
    assert second.status_code == 200
    assert second.json()["after"]["missing_cells"] == 0
    assert second.json()["dataset"]["parent_id"] == first["id"]


def test_deleting_source_keeps_processed_dataset(client, upload):
    ds = upload("duplicates.csv").json()
    new = clean(client, ds["id"], [{"type": "remove_duplicates"}]).json()["dataset"]
    assert client.delete(f"/api/datasets/{ds['id']}").status_code == 204
    got = client.get(f"/api/datasets/{new['id']}").json()
    assert got["parent_id"] is None
    assert client.get(f"/api/datasets/{new['id']}/preview").status_code == 200
    jobs = client.get("/api/jobs", params={"operation": "clean"}).json()["items"]
    assert jobs[0]["dataset_id"] is None and jobs[0]["dataset_label"] == "duplicates.csv"
