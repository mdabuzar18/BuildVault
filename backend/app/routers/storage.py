from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models import Artifact, Project, StoragePolicy, Release, User
from app.schemas import StorageOverviewResponse
from app.services.storage_service import storage_service
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/storage", tags=["Storage Management"])

@router.get("/overview", response_model=StorageOverviewResponse)
def get_storage_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    disk_stats = storage_service.get_disk_stats()
    
    # By Project
    projects = db.query(Project).all()
    by_project = []
    for p in projects:
        size_sum = db.query(func.sum(Artifact.file_size)).filter(Artifact.project_id == p.id).scalar() or 0
        art_count = db.query(Artifact).filter(Artifact.project_id == p.id).count()
        by_project.append({
            "project_id": p.id,
            "project_name": p.name,
            "size_bytes": size_sum,
            "artifact_count": art_count
        })

    # By File Type
    type_groups = db.query(
        Artifact.file_type,
        func.count(Artifact.id).label("count"),
        func.sum(Artifact.file_size).label("total_size")
    ).group_by(Artifact.file_type).all()

    by_file_type = [
        {
            "file_type": tg[0],
            "count": tg[1],
            "size_bytes": tg[2] or 0
        }
        for tg in type_groups
    ]

    # Largest Artifacts
    largest = db.query(Artifact).order_by(Artifact.file_size.desc()).limit(10).all()
    largest_list = [
        {
            "id": a.id,
            "name": a.name,
            "version": a.version,
            "project_name": a.project.name if a.project else "Unknown",
            "file_name": a.file_name,
            "file_size": a.file_size,
            "file_type": a.file_type,
            "sha256": a.sha256,
            "uploaded_at": a.created_at.isoformat()
        }
        for a in largest
    ]

    archived_count = db.query(Artifact).filter(Artifact.is_archived == True).count()

    return StorageOverviewResponse(
        total_disk_bytes=disk_stats["total_disk_bytes"],
        free_disk_bytes=disk_stats["free_disk_bytes"],
        buildvault_storage_bytes=disk_stats["buildvault_storage_bytes"],
        artifact_files_count=disk_stats["artifact_files_count"],
        by_project=by_project,
        by_file_type=by_file_type,
        largest_artifacts=largest_list,
        archived_count=archived_count
    )

@router.get("/policies")
def list_storage_policies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    policies = db.query(StoragePolicy).all()
    if not policies:
        default_pol = StoragePolicy(
            name="Standard 90-Day Retention",
            max_age_days=90,
            keep_minimum_versions=3,
            auto_archive_after_days=30,
            apply_to_unreleased_only=True,
            is_active=True
        )
        db.add(default_pol)
        db.commit()
        db.refresh(default_pol)
        policies = [default_pol]

    return policies

@router.post("/cleanup-preview")
def cleanup_preview(
    policy_id: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"]))
):
    """
    Dry-run preview of artifacts that would qualify for cleanup/archival based on retention policies.
    Guarantees that released artifacts in active environments are never cleaned up.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(days=90)
    
    # Active releases cannot be purged
    active_release_artifact_ids = db.query(Release.artifact_id).filter(Release.status == "active").all()
    protected_ids = {r[0] for r in active_release_artifact_ids}

    candidate_artifacts = db.query(Artifact).filter(
        Artifact.created_at < cutoff,
        Artifact.id.not_in(protected_ids)
    ).all()

    reclaimable_bytes = sum(a.file_size for a in candidate_artifacts)

    return {
        "qualifying_count": len(candidate_artifacts),
        "reclaimable_bytes": reclaimable_bytes,
        "protected_count": len(protected_ids),
        "candidates": [
            {
                "id": a.id,
                "name": a.name,
                "version": a.version,
                "file_size": a.file_size,
                "created_at": a.created_at.isoformat(),
                "release_stage": a.release_stage
            }
            for a in candidate_artifacts[:20]
        ]
    }
