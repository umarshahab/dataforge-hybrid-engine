from __future__ import annotations

import pandas as pd
import pytest

from app.services.engine.base import InvalidOperationError
from app.services.engine.pandas_engine import PandasEngine

engine = PandasEngine()


def run(src, ops, tmp_path):
    dst = tmp_path / "out.csv"
    res = engine.clean(src, dst, ops)
    return res, pd.read_csv(dst, dtype=str, keep_default_na=False)


def op(type_, **kw):
    return {"type": type_, **kw}


def test_remove_duplicates(samples, tmp_path):
    res, df = run(samples / "duplicates.csv", [op("remove_duplicates")], tmp_path)
    assert len(df) == 4 and list(df["id"]) == ["1", "2", "3", "4"]
    assert res.report["rows_removed"] == 3 and res.after["duplicate_rows"] == 0


def test_remove_duplicates_subset_keep_last(tmp_path):
    p = tmp_path / "s.csv"
    p.write_text("k,v\na,1\na,2\nb,3\n", encoding="utf-8")
    _, df = run(p, [op("remove_duplicates", subset=["k"], keep="last")], tmp_path)
    assert df.to_dict("records") == [{"k": "a", "v": "2"}, {"k": "b", "v": "3"}]


def test_original_file_is_never_modified(samples, tmp_path):
    src = tmp_path / "orig.csv"
    src.write_bytes((samples / "duplicates.csv").read_bytes())
    before = src.read_bytes()
    run(src, [op("remove_duplicates"), op("drop_columns", columns=["city"])], tmp_path)
    assert src.read_bytes() == before


def test_missing_mean_median_mode_constant(samples, tmp_path):
    res, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="mean", columns=["score"])], tmp_path)
    # present scores: 80.5, 72, 91, 66.5 -> mean 77.5 ; 3 cells filled
    assert df["score"].tolist()[2:4] == ["77.5", "77.5"] and res.report["values_changed"] == 3
    _, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="median", columns=["age"])], tmp_path)
    assert df["age"].tolist()[1] == "29"  # ages 29,35,23,31,28 -> median 29 (integer-like)
    _, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="mode", columns=["city"])], tmp_path)
    assert df["city"].tolist()[2] == "Bandung"  # Bandung(2) ties Jakarta(2) -> lexicographic smallest
    _, df = run(
        samples / "missing_values.csv",
        [op("handle_missing", strategy="constant", columns=["name"], value="unknown")],
        tmp_path,
    )
    assert df["name"].tolist()[2] == "unknown"


def test_mean_on_string_column_is_rejected(samples, tmp_path):
    with pytest.raises(InvalidOperationError, match="numeric"):
        engine.clean(samples / "missing_values.csv", None, [op("handle_missing", strategy="mean", columns=["name"])])


def test_mean_without_columns_only_touches_numeric_columns(samples, tmp_path):
    _, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="mean")], tmp_path)
    assert df["name"].tolist()[2] == ""  # string column untouched
    assert df["age"].tolist()[1] != ""


def test_drop_rows_and_columns_on_missing(samples, tmp_path):
    res, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="drop_rows")], tmp_path)
    assert len(df) == 1 and df["id"].tolist() == ["1"]
    _, df = run(samples / "missing_values.csv", [op("handle_missing", strategy="drop_columns")], tmp_path)
    assert list(df.columns) == ["id"]


def test_ffill_bfill(tmp_path):
    p = tmp_path / "f.csv"
    p.write_text("a,b\n1,x\n,\n3,z\n,\n", encoding="utf-8")
    _, df = run(p, [op("handle_missing", strategy="ffill")], tmp_path)
    assert df["a"].tolist() == ["1", "1", "3", "3"] and df["b"].tolist() == ["x", "x", "z", "z"]
    _, df = run(p, [op("handle_missing", strategy="bfill")], tmp_path)
    assert df["a"].tolist() == ["1", "3", "3", ""]  # trailing gap has nothing to pull from


def test_trim_and_replace(tmp_path):
    p = tmp_path / "t.csv"
    p.write_text('a,b\n"  x ",y\n"z","  y"\n', encoding="utf-8")
    res, df = run(p, [op("trim_whitespace")], tmp_path)
    assert df.to_dict("records") == [{"a": "x", "b": "y"}, {"a": "z", "b": "y"}]
    assert res.report["values_changed"] == 2
    res, df = run(p, [op("trim_whitespace"), op("replace_values", find="y", replace="Q", columns=["b"])], tmp_path)
    assert df["b"].tolist() == ["Q", "Q"] and res.report["operations"][1]["values_changed"] == 2
    _, df = run(p, [op("trim_whitespace"), op("replace_values", find="x", replace="", match="contains")], tmp_path)
    assert df["a"].tolist() == ["", "z"]


def test_rename_normalize_drop(tmp_path):
    p = tmp_path / "n.csv"
    p.write_text("First Name,Last-Name,2nd Value,First name\nA,B,1,C\n", encoding="utf-8")
    _, df = run(p, [op("normalize_column_names")], tmp_path)
    assert list(df.columns) == ["first_name", "last_name", "col_2nd_value", "first_name_2"]
    _, df = run(p, [op("rename_columns", mapping={"First Name": "fn"}), op("drop_columns", columns=["Last-Name"])], tmp_path)
    assert list(df.columns) == ["fn", "2nd Value", "First name"]
    with pytest.raises(InvalidOperationError):
        engine.clean(p, None, [op("rename_columns", mapping={"First Name": "Last-Name"})])
    with pytest.raises(InvalidOperationError):
        engine.clean(p, None, [op("drop_columns", columns=["First Name", "Last-Name", "2nd Value", "First name"])])
    with pytest.raises(InvalidOperationError, match="not found"):
        engine.clean(p, None, [op("drop_columns", columns=["nope"])])


def test_remove_empty_rows(tmp_path):
    p = tmp_path / "e.csv"
    p.write_text("a,b\n1,2\n NA , \n3,4\n", encoding="utf-8")
    res, df = run(p, [op("remove_empty_rows")], tmp_path)
    assert df["a"].tolist() == ["1", "3"] and res.report["rows_removed"] == 1


def test_convert_type(tmp_path):
    p = tmp_path / "c.csv"
    p.write_text("i,f,b,d\n3.0,1,Yes,2024-01-05\n4,2.50,no,05/02/2024\nabc,x,maybe,not a date\n,,,\n", encoding="utf-8")
    res, df = run(
        p,
        [op("convert_type", column="i", to="integer"), op("convert_type", column="f", to="float"),
         op("convert_type", column="b", to="boolean"), op("convert_type", column="d", to="datetime")],
        tmp_path,
    )  # fmt: skip
    assert df["i"].tolist() == ["3", "4", "", ""]
    assert df["f"].tolist() == ["1.0", "2.5", "", ""]
    assert df["b"].tolist() == ["true", "false", "", ""]
    assert df["d"].tolist()[0] == "2024-01-05"
    assert [o["details"]["invalid_values"] for o in res.report["operations"]] == [1, 1, 1, 1]


def test_filter_rows(samples, tmp_path):
    _, df = run(samples / "mixed.csv", [op("filter_rows", column="age", operator="gte", value="35")], tmp_path)
    assert df["name"].tolist() == ["Budi", "Citra", "Eko"]  # numeric compare (not "9" > "35")
    _, df = run(samples / "mixed.csv", [op("filter_rows", column="name", operator="contains", value="IT")], tmp_path)
    assert df["name"].tolist() == ["Citra"]
    _, df = run(samples / "missing_values.csv", [op("filter_rows", column="age", operator="not_missing")], tmp_path)
    assert len(df) == 5
    with pytest.raises(InvalidOperationError):
        engine.clean(samples / "mixed.csv", None, [op("filter_rows", column="name", operator="gt", value="a")])
    with pytest.raises(InvalidOperationError, match="requires a value"):
        engine.clean(samples / "mixed.csv", None, [op("filter_rows", column="name", operator="eq")])


def test_operations_that_remove_every_row_are_rejected(samples):
    with pytest.raises(InvalidOperationError, match="every row"):
        engine.clean(samples / "mixed.csv", None, [op("filter_rows", column="age", operator="gt", value="1000")])


def test_dry_run_writes_nothing_and_returns_sample(samples, tmp_path):
    res = engine.clean(samples / "duplicates.csv", None, [op("remove_duplicates")])
    assert res.rows_out == 4 and len(res.sample["rows"]) == 4
    assert list(tmp_path.glob("*")) == []


def test_before_after_snapshots(samples, tmp_path):
    res, _ = run(samples / "missing_values.csv", [op("handle_missing", strategy="constant", value="0")], tmp_path)
    assert res.before["missing_cells"] == 8 and res.after["missing_cells"] == 0
    assert res.after["completeness_pct"] == 100.0
