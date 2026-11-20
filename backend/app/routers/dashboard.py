from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models import Project, Artifact, Release, VerificationRecord, SecurityFinding, AuditLog, User
from app.schemas import DashboardStatsResponse
from app.services.storage_service import storage_service
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_projects = db.query(Project).count()
    total_artifacts = db.query(Artifact).count()
    verified_artifacts = db.query(Artifact).filter(Artifact.verification_status == "verified").count()
    integrity_failures = db.query(Artifact).filter(Artifact.verification_status.in_(["failed", "error"])).count()
    pending_releases = db.query(Artifact).filter(Artifact.release_stage == "development").count()
    
    disk_stats = storage_service.get_disk_stats()
    storage_usage_bytes = disk_stats["buildvault_storage_bytes"]
    
    security_findings_total = db.query(SecurityFinding).count()

    # Uploads over last 7 days ending TODAY (inclusive)
    now = datetime.now(timezone.utc)
    seven_days_ago = now - timedelta(days=6)
    
    # Generate daily buckets for past 7 days (now - 6 days ... now)
    uploads_map = {}
    for i in range(6, -1, -1):
        day_date = (now - timedelta(days=i)).strftime("%b %d")
        uploads_map[day_date] = 0

    all_arts = db.query(Artifact).all()
    for a in all_arts:
        if a.created_at:
            c_at = a.created_at
            if c_at.tzinfo is None:
                c_at = c_at.replace(tzinfo=timezone.utc)
            day_key = c_at.strftime("%b %d")
            if day_key in uploads_map:
                uploads_map[day_key] += 1

    uploads_over_time = [{"date": k, "count": v} for k, v in uploads_map.items()]

    # Verification trends
    verifications_total = db.query(VerificationRecord).count()
    verified_verifs = db.query(VerificationRecord).filter(VerificationRecord.status == "verified").count()
    failed_verifs = db.query(VerificationRecord).filter(VerificationRecord.status.in_(["failed", "error"])).count()

    verification_trends = [
        {"name": "Passed", "value": verified_verifs},
        {"name": "Failed / Tampered", "value": failed_verifs}
    ]

    # Security severity breakdown
    crit_count = db.query(SecurityFinding).filter(SecurityFinding.severity == "CRITICAL").count()
    high_count = db.query(SecurityFinding).filter(SecurityFinding.severity == "HIGH").count()
    med_count = db.query(SecurityFinding).filter(SecurityFinding.severity == "MEDIUM").count()
    low_count = db.query(SecurityFinding).filter(SecurityFinding.severity == "LOW").count()

    security_severity_distribution = [
        {"severity": "Critical", "count": crit_count, "color": "#ef4444"},
        {"severity": "High", "count": high_count, "color": "#f97316"},
        {"severity": "Medium", "count": med_count, "color": "#eab308"},
        {"severity": "Low", "count": low_count, "color": "#3b82f6"}
    ]

    # Artifact types distribution
    type_counts = db.query(
        Artifact.file_type,
        func.count(Artifact.id).label("count")
    ).group_by(Artifact.file_type).all()
    
    artifact_types = [
        {"type": tc[0].upper(), "count": tc[1]}
        for tc in type_counts
    ]

    # Recent activity stream
    recent_audit = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(8).all()
    recent_activity = [
        {
            "id": a.id,
            "actor": a.actor,
            "action": a.action,
            "resource": a.resource,
            "resource_id": a.resource_id,
            "status": a.status,
            "timestamp": a.timestamp.isoformat()
        }
        for a in recent_audit
    ]

    return DashboardStatsResponse(
        total_projects=total_projects,
        total_artifacts=total_artifacts,
        verified_artifacts=verified_artifacts,
        integrity_failures=integrity_failures,
        pending_releases=pending_releases,
        storage_usage_bytes=storage_usage_bytes,
        security_findings_total=security_findings_total,
        uploads_over_time=uploads_over_time,
        verification_trends=verification_trends,
        security_severity_distribution=security_severity_distribution,
        artifact_types=artifact_types,
        recent_activity=recent_activity
    )
