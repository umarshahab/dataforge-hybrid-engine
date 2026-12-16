from __future__ import annotations

import logging
import uuid
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.core.errors import ConflictError, NotFoundError, ValidationFailed
from app.models import Dataset, DatasetColumn, ProfilingResult
from app.services.engine.base import DataEngine, EngineError, PreviewQuery
from app.services.job_service import JobService
from app.storage.file_storage import FileStorage, sanitize_filename

logger = logging.getLogger("dataforge.datasets")

SORTABLE = {
    "created_at": Dataset.created_at,
    "original_filename": Dataset.original_filename,
    "file_size": Dataset.file_size,
    "row_count": Dataset.row_count,
    "column_count": Dataset.column_count,
}


class DatasetService:
    def __init__(
        self, db: Session, storage: FileStorage, engine: DataEngine, settings: Settings, jobs: JobService
    ) -> None:
        self.db, self.storage, self.engine, self.settings, self.jobs = db, storage, engine, settings, jobs

    # ------------------------------------------------------------------ helpers
    def get(self, dataset_id: uuid.UUID) -> Dataset:
        ds = self.db.scalar(
            select(Dataset).where(Dataset.id == dataset_id).options(selectinload(Dataset.columns))
        )
        if ds is None:
            raise NotFoundError("Dataset not found.")
        return ds

    def file_path(self, ds: Dataset) -> Path:
        path = self.storage.resolve(ds.kind, ds.stored_filename)
        if not path.is_file():
            logger.error("Metadata/file mismatch for dataset %s", ds.id)
            raise NotFoundError("The dataset file is missing from storage.")
        return path

    # ------------------------------------------------------------------ upload
    def upload(self, filename: str | None, stream) -> Dataset:  # noqa: ANN001
        name = sanitize_filename(filename)
        if not name.lower().endswith(".csv"):
            raise ValidationFailed("Only .csv files are supported.")

        with self.jobs.track("upload", metadata={"filename": name}) as job:
            saved = self.storage.save_upload(stream, "original", self.settings.max_upload_bytes)
            final: Path | None = None
            try:
                with open(saved.path, "rb") as fh:
                    if b"\x00" in fh.read(8192):
                        raise ValidationFailed("The file looks binary, not a text CSV.")
                try:
                    info = self.engine.inspect(saved.path)
                except EngineError as exc:
                    raise ValidationFailed(str(exc)) from exc
                existing = self.db.scalar(
                    select(Dataset).where(
                        Dataset.kind == "original",
                        Dataset.original_filename == name,
                        Dataset.checksum == saved.sha256,
                    )
                )
                if existing is not None and self.storage.resolve(existing.kind, existing.stored_filename).is_file():
                    raise ConflictError(f"Dataset '{name}' with identical content has already been uploaded.")
                stored = self.storage.new_stored_name()
                final = self.storage.commit(saved.path, "original", stored)
                ds = Dataset(
                    original_filename=name,
                    stored_filename=stored,
                    file_size=saved.size,
                    file_format="csv",
                    row_count=info.rows,
                    column_count=info.columns,
                    status="ready",
                    kind="original",
                    storage_path=f"uploads/{stored}",
                    checksum=saved.sha256,
                    columns=[
                        DatasetColumn(name=h, position=i, dtype=t)
                        for i, (h, t) in enumerate(zip(info.headers, info.dtypes, strict=True))
                    ],
                )
                self.db.add(ds)
                self.db.flush()
                job.dataset_id, job.dataset_label = ds.id, ds.original_filename
                job.input_rows = job.output_rows = info.rows
            except BaseException:
                self.storage.discard(saved.path)
                if final is not None:
                    self.storage.discard(final)
                raise
        # track() committed on success; make sure the dataset row is committed too.
        self.db.commit()
        return self.get(ds.id)

    # ------------------------------------------------------------------ list / detail
    def list(
        self,
        *,
        search: str | None,
        file_format: str | None,
        kind: str | None,
        status: str | None,
        sort_by: str,
        sort_desc: bool,
        page: int,
        page_size: int,
    ) -> tuple[list[Dataset], int]:
        stmt = select(Dataset)
        if search:
            stmt = stmt.where(func.lower(Dataset.original_filename).contains(search.lower(), autoescape=True))
        if file_format:
            stmt = stmt.where(Dataset.file_format == file_format)
        if kind:
            stmt = stmt.where(Dataset.kind == kind)
        if status:
            stmt = stmt.where(Dataset.status == status)
        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        col = SORTABLE.get(sort_by, Dataset.created_at)
        stmt = stmt.order_by(col.desc() if sort_desc else col.asc(), Dataset.id)
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)
        return list(self.db.scalars(stmt)), total

    def latest_profile_time(self, dataset_id: uuid.UUID):
        return self.db.scalar(
            select(func.max(ProfilingResult.created_at)).where(ProfilingResult.dataset_id == dataset_id)
        )

    # ------------------------------------------------------------------ delete
    def delete(self, dataset_id: uuid.UUID) -> None:
        ds = self.get(dataset_id)
        kind, stored = ds.kind, ds.stored_filename
        self.db.delete(ds)
        self.db.commit()  # metadata first: a leftover file is harmless, a dangling record is not
        self.storage.delete(kind, stored)

    # ------------------------------------------------------------------ preview
    def preview(
        self,
        dataset_id: uuid.UUID,
        *,
        page: int,
        page_size: int,
        columns: list[str] | None,
        search: str | None,
        sort_by: str | None,
        sort_desc: bool,
        filter_column: str | None,
        filter_value: str | None,
    ) -> dict:
        ds = self.get(dataset_id)
        query = PreviewQuery(
            offset=(page - 1) * page_size,
            limit=page_size,
            columns=columns,
            search=search or None,
            sort_by=sort_by,
            sort_desc=sort_desc,
            filter_column=filter_column,
            filter_value=filter_value,
        )
        try:
            result = self.engine.preview(self.file_path(ds), query)
        except EngineError as exc:
            raise ValidationFailed(str(exc)) from exc
        return {**result, "page": page, "page_size": page_size}
