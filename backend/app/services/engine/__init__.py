"""Engine factory and Rust-extension status.

The Rust extension (`rust_engine`, built by Maturin) is not wired in yet; until the MSVC linker is
available the reference pandas engine is used. `rust_engine_status()` reports honestly.
"""

from __future__ import annotations

import importlib
from typing import Any

from app.services.engine.base import DataEngine
from app.services.engine.pandas_engine import PandasEngine


def create_engine() -> DataEngine:
    return PandasEngine()


def rust_engine_status() -> dict[str, Any]:
    try:
        module = importlib.import_module("rust_engine")
    except ImportError as exc:
        return {"available": False, "version": None, "detail": f"rust_engine not importable: {exc}"}
    return {
        "available": True,
        "version": getattr(module, "__version__", None),
        "detail": "Extension importable (not yet used by the service layer).",
    }
