import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.config import settings
from app.database import Base, engine, get_db
from app.seed import seed_database
from app.models import User
from app.utils.dependencies import require_role
from app.routers import (
    auth, projects, artifacts, integrity, builds, ci,
    sbom, security, releases, audit, storage, dashboard
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Ensure tables exist
    Base.metadata.create_all(bind=engine)
    # Auto-seed initial admin and demo data if not yet present
    seed_database(force=False)
    yield
    # Shutdown

app = FastAPI(
    title="BuildVault API",
    description="Software Artifact Integrity & Lifecycle Management Platform API",
    version=settings.VERSION,
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(artifacts.router)
app.include_router(integrity.router)
app.include_router(builds.router)
app.include_router(ci.router)
app.include_router(sbom.router)
app.include_router(security.router)
app.include_router(releases.router)
app.include_router(audit.router)
app.include_router(storage.router)
app.include_router(dashboard.router)

@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }

@app.post("/api/demo/seed", tags=["Development"])
def trigger_seed(
    force: bool = False,
    current_user: User = Depends(require_role(["admin"]))
):
    """Explicitly trigger development / demo data seeding."""
    seed_database(force=force)
    return {"message": "Demo data seeded successfully"}
