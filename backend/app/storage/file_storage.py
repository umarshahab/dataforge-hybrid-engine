"""Local filesystem storage for dataset files.

Safety rules:
- Stored filenames are server-generated UUIDs; user-supplied names are never used for paths.
- `resolve()` re-validates the stored name and checks the final path stays inside its directory.
- Uploads are streamed to a `.part` file, size-limited, hashed, and only then atomically renamed.
"""

from __future__ import annotations

import hashlib
import logging
import os
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

from app.core.errors import PayloadTooLarge

logger = logging.getLogger("dataforge.storage")

STORED_NAME_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.csv$")
CHUNK = 1024 * 1024


@dataclass(frozen=True)
class SavedUpload:
    path: Path
    size: int
    sha256: str


def sanitize_filename(name: str | None) -> str:
    """Display-only name: strips directories and control characters, bounded length."""
    base = Path((name or "").replace("\\", "/")).name
    base = re.sub(r"[\x00-\x1f\x7f]", "", base).strip()
    return base[:255] or "dataset.csv"


class FileStorage:
    def __init__(self, upload_dir: Path, processed_dir: Path) -> None:
        self._dirs = {"original": upload_dir, "processed": processed_dir}

    def ensure_dirs(self) -> None:
        for d in self._dirs.values():
            d.mkdir(parents=True, exist_ok=True)
            for stale in d.glob("*.part"):
                stale.unlink(missing_ok=True)

    def directory(self, kind: str) -> Path:
        return self._dirs[kind]

    @staticmethod
    def new_stored_name() -> str:
        return f"{uuid.uuid4()}.csv"

    def resolve(self, kind: str, stored_name: str) -> Path:
        if not STORED_NAME_RE.fullmatch(stored_name):
            raise ValueError("Invalid stored filename.")
        base = self._dirs[kind].resolve()
        path = (base / stored_name).resolve()
        if path.parent != base:
            raise ValueError("Path escapes storage directory.")
        return path

    def save_upload(self, stream: BinaryIO, kind: str, max_bytes: int) -> SavedUpload:
        tmp = self._dirs[kind] / f"{uuid.uuid4()}.part"
        digest, size = hashlib.sha256(), 0
        try:
            with open(tmp, "wb") as out:
                while chunk := stream.read(CHUNK):
                    size += len(chunk)
                    if size > max_bytes:
                        raise PayloadTooLarge(f"File exceeds the maximum size of {max_bytes // (1024 * 1024)} MB.")
                    digest.update(chunk)
                    out.write(chunk)
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
        return SavedUpload(path=tmp, size=size, sha256=digest.hexdigest())

    def temp_path(self, kind: str) -> Path:
        return self._dirs[kind] / f"{uuid.uuid4()}.part"

    def commit(self, tmp: Path, kind: str, stored_name: str) -> Path:
        final = self.resolve(kind, stored_name)
        os.replace(tmp, final)
        return final

    @staticmethod
    def discard(path: Path) -> None:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.warning("Could not remove file %s", path.name)

    def delete(self, kind: str, stored_name: str) -> None:
        try:
            self.resolve(kind, stored_name).unlink(missing_ok=True)
        except (OSError, ValueError):
            logger.warning("Could not remove stored file %s", stored_name)

    @staticmethod
    def file_sha256(path: Path) -> str:
        digest = hashlib.sha256()
        with open(path, "rb") as fh:
            while chunk := fh.read(CHUNK):
                digest.update(chunk)
        return digest.hexdigest()

    def stats(self, kind: str) -> tuple[int, int]:
        files = [p for p in self._dirs[kind].glob("*.csv") if p.is_file()]
        return len(files), sum(p.stat().st_size for p in files)
