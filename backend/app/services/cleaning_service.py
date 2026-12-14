from __future__ import annotations

import logging
import uuid
from pathlib import Path
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.errors import ValidationFailed
from app.models import CleaningOperation, Dataset, DatasetColumn
from app.schemas.processing import CleanRequest
from app.services.dataset_service import DatasetService
from app.services.engine.base import DataEngine, EngineError
from app.services.job_service import JobService
from app.storage.file_storage import FileStorage, sanitize_filename

logger = logging.getLogger("dataforge.cleaning")


class CleaningService:
    def __init__(
        self, db: Session, datasets: DatasetService, storage: FileStorage, engine: DataEngine, jobs: JobService
    ) -> None:
        self.db, self.datasets, self.storage, self.engine, self.jobs = db, datasets, storage, engine, jobs

    def clean(self, dataset_id: uuid.UUID, request: CleanRequest) -> dict[str, Any]:
        src_ds = self.datasets.get(dataset_id)
        src_path = self.datasets.file_path(src_ds)
        ops = [op.model_dump(exclude_none=False) for op in request.operations]

        if request.dry_run:  # preview: nothing is written, no job/history is recorded
            try:
                result = self.engine.clean(src_path, None, ops)
            except EngineError as exc:
                raise ValidationFailed(str(exc)) from exc
            return self._response(result, dry_run=True)

        meta = {"operations": [o["type"] for o in ops]}
        with self.jobs.track("clean", src_ds, input_rows=src_ds.row_count, metadata=meta) as job:
            tmp = self.storage.temp_path("processed")
            final: Path | None = None
            try:
                try:
                    result = self.engine.clean(src_path, tmp, ops)
                except EngineError as exc:
                    raise ValidationFailed(str(exc)) from exc
                stored = self.storage.new_stored_name()
                final = self.storage.commit(tmp, "processed", stored)
                headers = result.sample["columns"]
                new_ds = Dataset(
                    original_filename=self._output_name(src_ds.original_filename, request.output_name),
                    stored_filename=stored,
                    file_size=final.stat().st_size,
                    file_format="csv",
                    row_count=result.rows_out,
                    column_count=result.columns_out,
                    status="ready",
                    kind="processed",
                    storage_path=f"processed/{stored}",
                    checksum=self.storage.file_sha256(final),
                    parent_id=src_ds.id,
                    columns=[DatasetColumn(name=h, position=i, dtype="unknown") for i, h in enumerate(headers)],
                )
                self.db.add(new_ds)
                self.db.flush()
                self._refresh_dtypes(new_ds, final)
                self.db.add(
                    CleaningOperation(
                        job_id=job.id,
                        source_dataset_id=src_ds.id,
                        result_dataset_id=new_ds.id,
                        operations=ops,
                        report=result.report,
                        rows_before=result.report["rows_before"],
                        rows_after=result.report["rows_after"],
                        values_changed=result.report["values_changed"],
                    )
                )
                job.output_rows = result.rows_out
            except BaseException:
                self.storage.discard(tmp)
                if final is not None:
                    self.storage.discard(final)
                raise
        self.db.commit()
        out = self._response(result, dry_run=False)
        out["dataset"] = self.datasets.get(new_ds.id)
        out["job_id"] = job.id
        return out

    def history(self, dataset_id: uuid.UUID) -> list[CleaningOperation]:
        self.datasets.get(dataset_id)
        stmt = (
            select(CleaningOperation)
            .where(
                or_(
                    CleaningOperation.source_dataset_id == dataset_id,
                    CleaningOperation.result_dataset_id == dataset_id,
                )
            )
            .order_by(CleaningOperation.created_at.desc(), CleaningOperation.id.desc())
        )
        return list(self.db.scalars(stmt))

    # ------------------------------------------------------------------
    def _refresh_dtypes(self, ds: Dataset, path: Path) -> None:
        try:
            info = self.engine.inspect(path)
        except EngineError:  # cannot happen for engine-written files; keep "unknown" rather than fail
            return
        dtypes = dict(zip(info.headers, info.dtypes, strict=True))
        for col in ds.columns:
            col.dtype = dtypes.get(col.name, col.dtype)

    @staticmethod
    def _output_name(source_name: str, requested: str | None) -> str:
        if requested:
            name = sanitize_filename(requested)
        else:
            stem = source_name[:-4] if source_name.lower().endswith(".csv") else source_name
            name = f"{stem}_cleaned.csv"
        return name if name.lower().endswith(".csv") else f"{name}.csv"

    @staticmethod
    def _response(result, *, dry_run: bool) -> dict[str, Any]:  # noqa: ANN001
        return {
            "dry_run": dry_run,
            "report": result.report,
            "before": result.before,
            "after": result.after,
            "sample": result.sample,
            "dataset": None,
            "job_id": None,
        }
