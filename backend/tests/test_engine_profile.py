from __future__ import annotations

import pytest

from app.services.engine.base import EmptyDatasetError, MalformedDatasetError
from app.services.engine.pandas_engine import PandasEngine

engine = PandasEngine()


def col(profile, name):
    return next(c for c in profile["columns"] if c["name"] == name)


def test_inspect_each_sample(samples):
    assert engine.inspect(samples / "numeric.csv").dtypes == ["integer", "float", "integer", "integer"]
    assert engine.inspect(samples / "categorical.csv").dtypes == ["string"] * 3
    r = engine.inspect(samples / "mixed.csv")
    assert (r.rows, r.columns) == (6, 6)
    assert r.headers == ["id", "name", "age", "salary", "active", "joined"]


@pytest.mark.parametrize(
    ("name", "exc"),
    [("empty.csv", EmptyDatasetError), ("header_only.csv", EmptyDatasetError), ("malformed.csv", MalformedDatasetError)],
)
def test_inspect_errors(samples, name, exc):
    with pytest.raises(exc):
        engine.inspect(samples / name)


def test_inspect_rejects_non_utf8(tmp_path):
    p = tmp_path / "latin.csv"
    p.write_bytes("a,b\nkaf\xe9,1\n".encode("latin-1"))
    with pytest.raises(MalformedDatasetError):
        engine.inspect(p)


def test_utf8_bom_is_handled(tmp_path):
    p = tmp_path / "bom.csv"
    p.write_bytes(b"\xef\xbb\xbfa,b\n1,2\n")
    assert engine.inspect(p).headers == ["a", "b"]


def test_quoted_fields_with_commas_and_newlines(tmp_path):
    p = tmp_path / "q.csv"
    p.write_text('id,note\n1,"hello, world"\n2,"line1\nline2"\n', encoding="utf-8")
    assert engine.inspect(p).rows == 2


def test_profile_numeric_statistics(samples):
    prof = engine.profile(samples / "numeric.csv")
    x = col(prof, "x")  # 1.5, 3.0, ... 18.0
    assert x["dtype"] == "float"
    assert x["min"] == 1.5 and x["max"] == 18.0
    assert x["mean"] == pytest.approx(9.75) and x["median"] == pytest.approx(9.75)
    assert x["std"] == pytest.approx(1.5 * 13**0.5)  # sample std of 1..12 is sqrt(13); scaled by 1.5
    assert sum(b["count"] for b in x["histogram"]) == 12
    assert prof["overview"]["rows"] == 12 and prof["overview"]["missing_cells"] == 0
    assert prof["overview"]["completeness_pct"] == 100.0


def test_profile_missing_values(samples):
    prof = engine.profile(samples / "missing_values.csv")
    ov = prof["overview"]
    assert ov["missing_cells"] == 8 and ov["completeness_pct"] == pytest.approx(77.14)
    assert col(prof, "age")["null_count"] == 2  # "" and "NA"
    assert col(prof, "score")["null_count"] == 3  # "N/A", "" and "null"
    assert col(prof, "score")["dtype"] == "float"


def test_profile_does_not_compute_numeric_stats_for_strings(samples):
    c = col(engine.profile(samples / "categorical.csv"), "city")
    assert c["dtype"] == "string"
    assert c["mean"] is None and c["median"] is None and c["std"] is None and c["histogram"] == []
    assert c["top_values"][0] == {"value": "Jakarta", "count": 3, "pct": 37.5}
    assert c["unique_count"] == 4


def test_profile_duplicates(samples):
    ov = engine.profile(samples / "duplicates.csv")["overview"]
    assert ov["duplicate_rows"] == 3 and ov["unique_rows"] == 4 and ov["duplicate_pct"] == pytest.approx(42.86)


def test_profile_datetime_boolean(samples):
    prof = engine.profile(samples / "mixed.csv")
    assert col(prof, "active")["dtype"] == "boolean" and col(prof, "active")["mean"] is None
    j = col(prof, "joined")
    assert j["dtype"] == "datetime" and j["min"].startswith("2015-05-30") and j["max"].startswith("2022-01-15")


def test_leading_zero_numbers_are_strings(tmp_path):
    p = tmp_path / "zip.csv"
    p.write_text("zip\n00123\n10456\n", encoding="utf-8")
    assert engine.inspect(p).dtypes == ["string"]


def test_all_missing_column_is_empty_dtype(tmp_path):
    p = tmp_path / "e.csv"
    p.write_text("a,b\n1,\n2,NA\n", encoding="utf-8")
    prof = engine.profile(p)
    assert col(prof, "b")["dtype"] == "empty" and col(prof, "b")["null_count"] == 2


def test_profile_is_json_serializable(samples):
    import json

    for n in ["numeric", "categorical", "mixed", "missing_values", "duplicates"]:
        json.dumps(engine.profile(samples / f"{n}.csv"), allow_nan=False)
