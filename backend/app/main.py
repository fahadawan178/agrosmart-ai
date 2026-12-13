"""AgroSmart AI FastAPI application."""
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.routers import (
    assistant, auth, crops, dashboard, disease, expenses, farms, fields,
    harvests, irrigation, notifications, recommendations, reports, users, weather,
)
from app.core.config import settings
from app.database.base import Base
from app.database.session import engine
from app.models import models  # noqa: F401  (register all tables)

logger = logging.getLogger("agrosmart")

app = FastAPI(
    title="AgroSmart AI API",
    description="Smart agriculture platform API for farmers in Pakistan.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    return {
        "service": "AgroSmart AI API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
        "api_base": "/api/v1",
    }


for module in (auth, users, farms, fields, crops, weather, recommendations,
               disease, irrigation, expenses, harvests, assistant, reports,
               notifications, dashboard):
    app.include_router(module.router, prefix="/api/v1")

# Create tables on startup/import so SQLite quick mode and fresh deployments
# work without a separate migration step. Alembic migrations remain available
# for managed PostgreSQL deployments. Failures are logged, not fatal, so the
# health endpoint can still report.
try:
    Base.metadata.create_all(bind=engine)
except Exception:  # pragma: no cover - depends on deployment database
    logger.exception("Could not create database tables on startup")
