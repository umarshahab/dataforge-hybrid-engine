"""Engine contract.

The *DataEngine* interface is what the service layer depends on. Today it is implemented by
`PandasEngine` (a reference implementation). The Rust engine (PyO3) will implement the same
contract and be validated against the reference through parity tests.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol


class EngineError(Exception):
    """Base class for errors raised by an engine."""


class EmptyDatasetError(EngineError):
    """File is empty or has no data rows."""


class MalformedDatasetError(EngineError):
    """File cannot be parsed as CSV (bad quoting, ragged rows, bad header, encoding...)."""


class InvalidOperationError(EngineError):
    """A cleaning operation or query has invalid parameters (unknown column, bad strategy...)."""


@dataclass(frozen=True)
class InspectResult:
    rows: int
    columns: int
    headers: list[str]
    dtypes: list[str]


@dataclass(frozen=True)
class PreviewQuery:
    offset: int = 0
    limit: int = 50
    columns: list[str] | None = None
    search: str | None = None
    sort_by: str | None = None
    sort_desc: bool = False
    filter_column: str | None = None
    filter_value: str | None = None


@dataclass
class CleanResult:
    report: dict[str, Any]
    rows_out: int
    columns_out: int
    before: dict[str, Any]
    after: dict[str, Any]
    sample: dict[str, Any] = field(default_factory=dict)


class DataEngine(Protocol):
    name: str

    def inspect(self, path: Path) -> InspectResult: ...

    def profile(self, path: Path) -> dict[str, Any]: ...

    def preview(self, path: Path, query: PreviewQuery) -> dict[str, Any]: ...

    def clean(self, src: Path, dst: Path | None, operations: list[dict[str, Any]]) -> CleanResult:
        """Apply operations to `src`. When `dst` is None this is a dry run (nothing is written)."""
        ...
