from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import datasets, system
from app.core.config import Settings, get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.database.migrate import upgrade_to_head
from app.database.session import create_db_engine, create_session_factory
from app.services.engine import create_engine
from app.storage.file_storage import FileStorage

logger = logging.getLogger("dataforge")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    db_engine = create_db_engine(settings.effective_database_url)
    storage = FileStorage(settings.upload_dir, settings.processed_dir)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        storage.ensure_dirs()
        if settings.auto_migrate:
            upgrade_to_head(settings.effective_database_url)
        if settings.is_sqlite:
            logger.warning("DATABASE_URL is empty/SQLite: using the local development database.")
        yield
        db_engine.dispose()

    app = FastAPI(
        title=f"{settings.app_name} API",
        version=settings.app_version,
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.db_engine = db_engine
    app.state.session_factory = create_session_factory(db_engine)
    app.state.storage = storage
    app.state.engine = create_engine()

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition"],
    )
    register_error_handlers(app, debug=settings.debug)

    api = APIRouter(prefix="/api")
    api.include_router(system.router)
    api.include_router(datasets.router)
    app.include_router(api)
    return app


app = create_app()
