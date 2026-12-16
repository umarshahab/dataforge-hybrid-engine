from __future__ import annotations

import uuid

import pytest


def analyze(client, ds_id, payload):
    return client.post(f"/api/datasets/{ds_id}/analytics", json=payload)


def test_eda_summary_mixed(client, upload):
    ds = upload("mixed.csv").json()
    r = analyze(client, ds["id"], {"analysis_type": "eda_summary"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["rows"] == 6 and body["columns"] == 6
    assert {c["column"] for c in body["numeric_summary"]} == {"id", "age", "salary"}
    assert {c["column"] for c in body["categorical_summary"]} == {"name", "active", "joined"}
    age = next(c for c in body["numeric_summary"] if c["column"] == "age")
    assert age["min"] == 23 and age["max"] == 52 and age["iqr"] == pytest.approx(39.5 - 29.5)
    assert age["skewness"] is not None and age["variance"] is not None


def test_correlation_pearson_and_spearman(client, upload):
    ds = upload("numeric.csv").json()
    r = analyze(client, ds["id"], {"analysis_type": "correlation", "method": "pearson"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["columns"] == ["id", "x", "y", "score"]
    # x = 1.5 * id -> perfect +1.0 correlation; score = 100 - 3 * id -> perfect -1.0
    assert body["matrix"][0][1] == pytest.approx(1.0)
    assert body["matrix"][0][3] == pytest.approx(-1.0)
    assert len(body["top_pairs"]) == 6

    sp = analyze(client, ds["id"], {"analysis_type": "correlation", "columns": ["x", "y"], "method": "spearman"})
    assert sp.status_code == 200
    assert sp.json()["matrix"][0][1] == pytest.approx(1.0)


def test_correlation_rejects_non_numeric_or_single_column(client, upload):
    cat = upload("categorical.csv").json()
    assert analyze(client, cat["id"], {"analysis_type": "correlation"}).status_code == 422

    mixed = upload("mixed.csv").json()
    r = analyze(client, mixed["id"], {"analysis_type": "correlation", "columns": ["age", "name"]})
    assert r.status_code == 422 and "numeric" in r.json()["error"]["message"].lower()


def test_distribution_numeric_and_categorical(client, upload):
    ds = upload("mixed.csv").json()
    num = analyze(client, ds["id"], {"analysis_type": "distribution", "column": "age", "bins": 4})
    assert num.status_code == 200, num.text
    nb = num.json()
    assert nb["is_numeric"] is True
    assert sum(b["count"] for b in nb["histogram"]) == 6
    assert nb["boxplot"]["median"] == pytest.approx(33.0)

    cat_ds = upload("categorical.csv").json()
    cat = analyze(client, cat_ds["id"], {"analysis_type": "distribution", "column": "city"})
    assert cat.status_code == 200
    cb = cat.json()
    assert cb["is_numeric"] is False
    assert cb["boxplot"] is None
    assert cb["frequencies"][0] == {"value": "Jakarta", "count": 3, "pct": 37.5}


def test_outliers_iqr_and_zscore(client, upload):
    csv_data = (
        b"id,val\n1,10\n2,11\n3,12\n4,10\n5,11\n6,12\n7,10\n8,11\n9,12\n10,200\n"
    )
    ds = upload(content=csv_data, filename="outliers.csv").json()
    iqr_res = analyze(client, ds["id"], {"analysis_type": "outliers", "column": "val", "method": "iqr"})
    assert iqr_res.status_code == 200, iqr_res.text
    ib = iqr_res.json()
    assert ib["outlier_count"] == 1 and ib["sample_outliers"][0] == {"row_index": 10, "value": 200.0}

    z_res = analyze(
        client, ds["id"], {"analysis_type": "outliers", "column": "val", "method": "zscore", "threshold": 2.5}
    )
    assert z_res.status_code == 200
    assert z_res.json()["outlier_count"] == 1

    mixed = upload("mixed.csv").json()
    assert analyze(client, mixed["id"], {"analysis_type": "outliers", "column": "name"}).status_code == 422


def test_groupby_aggregations_and_validation(client, upload):
    ds = upload("mixed.csv").json()
    r = analyze(
        client, ds["id"], {"analysis_type": "groupby", "group_by": "active", "target": "salary", "agg": "mean"}
    )
    assert r.status_code == 200, r.text
    groups = {g["group"]: g for g in r.json()["groups"]}
    assert groups["false"]["count"] == 2 and groups["false"]["value"] == pytest.approx(10100000.0)
    assert groups["true"]["count"] == 4

    cnt = analyze(client, ds["id"], {"analysis_type": "groupby", "group_by": "active", "agg": "count"})
    assert cnt.status_code == 200
    assert sum(g["count"] for g in cnt.json()["groups"]) == 6

    bad = analyze(
        client, ds["id"], {"analysis_type": "groupby", "group_by": "active", "target": "name", "agg": "mean"}
    )
    assert bad.status_code == 422


def test_relationship_all_four_modes(client, upload):
    num_ds = upload("numeric.csv").json()
    sc = analyze(client, num_ds["id"], {"analysis_type": "relationship", "x_column": "id", "y_column": "x"})
    assert sc.status_code == 200
    assert sc.json()["mode"] == "scatter" and sc.json()["pearson_r"] == pytest.approx(1.0)
    assert sc.json()["slope"] == pytest.approx(1.5) and len(sc.json()["points"]) == 12

    mix_ds = upload("mixed.csv").json()
    tr = analyze(client, mix_ds["id"], {"analysis_type": "relationship", "x_column": "joined", "y_column": "salary"})
    assert tr.status_code == 200 and tr.json()["mode"] == "trend"
    assert tr.json()["points"][0]["x"] == "2015-05-30"  # sorted chronologically

    gn = analyze(client, mix_ds["id"], {"analysis_type": "relationship", "x_column": "active", "y_column": "age"})
    assert gn.status_code == 200 and gn.json()["mode"] == "grouped_numeric"
    assert len(gn.json()["grouped"]) == 2

    cat_ds = upload("categorical.csv").json()
    ct = analyze(client, cat_ds["id"], {"analysis_type": "relationship", "x_column": "city", "y_column": "plan"})
    assert ct.status_code == 200 and ct.json()["mode"] == "crosstab"
    assert sum(sum(row) for row in ct.json()["crosstab"]["counts"]) == 8


def test_analytics_records_job_and_handles_errors(client, upload):
    ds = upload("mixed.csv").json()
    assert analyze(client, ds["id"], {"analysis_type": "eda_summary"}).status_code == 200
    assert analyze(client, ds["id"], {"analysis_type": "distribution", "column": "nope"}).status_code == 422

    jobs = client.get("/api/jobs", params={"operation": "analytics"}).json()["items"]
    assert len(jobs) == 2
    assert {j["status"] for j in jobs} == {"completed", "failed"}

    assert analyze(client, uuid.uuid4(), {"analysis_type": "eda_summary"}).status_code == 404
    assert analyze(client, ds["id"], {"analysis_type": "bogus"}).status_code == 422
