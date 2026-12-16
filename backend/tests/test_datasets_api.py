from __future__ import annotations

import io
import uuid


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_upload_and_detail(client, upload):
    r = upload("mixed.csv")
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["row_count"] == 6 and body["column_count"] == 6
    assert body["original_filename"] == "mixed.csv"
    assert body["stored_filename"].endswith(".csv") and body["stored_filename"] != "mixed.csv"
    assert len(body["checksum"]) == 64
    assert "storage_path" not in body
    assert [c["dtype"] for c in body["columns"]] == ["integer", "string", "integer", "float", "boolean", "datetime"]
    got = client.get(f"/api/datasets/{body['id']}")
    assert got.status_code == 200 and got.json()["id"] == body["id"]


def test_upload_creates_job(client, upload):
    ds = upload("numeric.csv").json()
    jobs = client.get("/api/jobs", params={"operation": "upload"}).json()
    assert jobs["total"] == 1
    job = jobs["items"][0]
    assert job["status"] == "completed" and job["dataset_id"] == ds["id"] and job["input_rows"] == 12


def test_upload_rejects_non_csv_extension(client, upload):
    r = upload(content=b"a,b\n1,2\n", filename="data.xlsx")
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation_failed"


def test_upload_rejects_binary_content_with_csv_name(client, upload):
    r = upload(content=b"PK\x03\x04\x00\x00binary", filename="fake.csv")
    assert r.status_code == 422


def test_upload_rejects_empty_header_only_and_malformed(client, upload, settings):
    assert upload("empty.csv").status_code == 422
    assert upload("header_only.csv").status_code == 422
    assert upload("malformed.csv").status_code == 422
    assert upload(content=b"a,a\n1,2\n", filename="dup.csv").status_code == 422
    assert upload(content=b"a,,c\n1,2,3\n", filename="blank_header.csv").status_code == 422
    # nothing may be left in storage after rejected uploads
    assert list(settings.upload_dir.glob("*")) == []
    assert client.get("/api/datasets").json()["total"] == 0


def test_upload_rejects_too_large(client, upload, settings):
    big = b"a,b\n" + b"1,2\n" * (settings.max_upload_bytes // 4 + 10)
    r = upload(content=big, filename="big.csv")
    assert r.status_code == 413
    assert list(settings.upload_dir.glob("*")) == []


def test_malicious_filename_is_not_used_for_storage(client, upload, settings):
    r = upload(content=b"a,b\n1,2\n", filename="../../etc/passwd.csv")
    assert r.status_code == 201
    body = r.json()
    assert body["original_filename"] == "passwd.csv"
    files = [p.name for p in settings.upload_dir.glob("*")]
    assert files == [body["stored_filename"]]
    r2 = upload(content=b"a,b\n1,2\n", filename="..\\..\\windows\\evil.csv")
    assert r2.json()["original_filename"] == "evil.csv"


def test_list_search_filter_sort_pagination(client, upload):
    for n in ["numeric.csv", "mixed.csv", "categorical.csv"]:
        assert upload(n).status_code == 201
    r = client.get("/api/datasets", params={"search": "MIX"}).json()
    assert r["total"] == 1 and r["items"][0]["original_filename"] == "mixed.csv"
    r = client.get("/api/datasets", params={"sort_by": "row_count", "sort_dir": "asc"}).json()
    assert [i["row_count"] for i in r["items"]] == sorted(i["row_count"] for i in r["items"])
    r = client.get("/api/datasets", params={"page_size": 2, "page": 2}).json()
    assert r["total"] == 3 and len(r["items"]) == 1
    assert client.get("/api/datasets", params={"search": "%"}).json()["total"] == 0  # wildcard is escaped
    assert client.get("/api/datasets", params={"page_size": 1000}).status_code == 422


def test_download_returns_identical_bytes(client, upload, samples):
    ds = upload("categorical.csv").json()
    r = client.get(f"/api/datasets/{ds['id']}/download")
    assert r.status_code == 200
    assert r.content == (samples / "categorical.csv").read_bytes()
    assert "categorical.csv" in r.headers["content-disposition"]


def test_delete_removes_metadata_and_file(client, upload, settings):
    ds = upload("numeric.csv").json()
    assert len(list(settings.upload_dir.glob("*.csv"))) == 1
    assert client.delete(f"/api/datasets/{ds['id']}").status_code == 204
    assert client.get(f"/api/datasets/{ds['id']}").status_code == 404
    assert list(settings.upload_dir.glob("*.csv")) == []
    assert client.delete(f"/api/datasets/{ds['id']}").status_code == 404


def test_unknown_dataset_is_404_with_error_shape(client):
    r = client.get(f"/api/datasets/{uuid.uuid4()}")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"
    assert client.get("/api/datasets/not-a-uuid").status_code == 422


def test_missing_file_on_disk_is_reported_not_crashed(client, upload, settings):
    ds = upload("numeric.csv").json()
    for p in settings.upload_dir.glob("*.csv"):
        p.unlink()
    r = client.get(f"/api/datasets/{ds['id']}/preview")
    assert r.status_code == 404


def test_preview_pagination_columns_search_sort_filter(client, upload):
    ds = upload("mixed.csv").json()
    base = f"/api/datasets/{ds['id']}/preview"
    r = client.get(base, params={"page_size": 2}).json()
    assert r["total_rows"] == 6 and len(r["rows"]) == 2 and r["page"] == 1
    r = client.get(base, params={"page": 3, "page_size": 2}).json()
    assert [row["id"] for row in r["rows"]] == ["5", "6"]
    r = client.get(base, params={"columns": ["name", "age"]}).json()
    assert [c["name"] for c in r["columns"]] == ["name", "age"] and set(r["rows"][0]) == {"name", "age"}
    r = client.get(base, params={"search": "citra"}).json()
    assert r["total_rows"] == 1 and r["rows"][0]["name"] == "Citra"
    r = client.get(base, params={"sort_by": "age", "sort_dir": "desc"}).json()  # numeric sort, not lexicographic
    assert [row["age"] for row in r["rows"]] == ["52", "41", "35", "31", "29", "23"]
    r = client.get(base, params={"filter_column": "active", "filter_value": "true"}).json()
    assert r["total_rows"] == 4
    assert client.get(base, params={"sort_by": "nope"}).status_code == 422
    assert client.get(base, params={"columns": ["nope"]}).status_code == 422
    assert client.get(base, params={"page_size": 500}).status_code == 422


def test_preview_reports_missing_as_null(client, upload):
    ds = upload("missing_values.csv").json()
    rows = client.get(f"/api/datasets/{ds['id']}/preview").json()["rows"]
    assert rows[1]["age"] is None and rows[2]["score"] is None and rows[4]["age"] is None


def test_duplicate_identical_upload_prevents_metadata_duplication(client, upload, settings):
    first = upload("mixed.csv")
    assert first.status_code == 201
    dup = upload("mixed.csv")
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "conflict"
    assert client.get("/api/datasets").json()["total"] == 1
    assert len(list(settings.upload_dir.glob("*.csv"))) == 1
    # After deleting, uploading the same file again succeeds cleanly
    assert client.delete(f"/api/datasets/{first.json()['id']}").status_code == 204
    assert upload("mixed.csv").status_code == 201
