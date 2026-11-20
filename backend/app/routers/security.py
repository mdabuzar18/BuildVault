from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import SecurityScan, SecurityFinding, Artifact, Project, User
from app.schemas import SecurityScanResponse, SecurityFindingResponse
from app.services.security_service import security_service
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/security", tags=["Security Center"])

@router.post("/artifacts/{id}/scan", response_model=SecurityScanResponse)
def run_security_scan(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    scan = security_service.scan_artifact(db, id, actor=current_user.username)
    findings = [
        SecurityFindingResponse.model_validate(f)
        for f in scan.findings
    ]
    return SecurityScanResponse(
        id=scan.id,
        artifact_id=scan.artifact_id,
        artifact_name=scan.artifact.name if scan.artifact else None,
        scanner_name=scan.scanner_name,
        status=scan.status,
        critical_count=scan.critical_count,
        high_count=scan.high_count,
        medium_count=scan.medium_count,
        low_count=scan.low_count,
        unknown_count=scan.unknown_count,
        findings=findings,
        scanned_at=scan.scanned_at
    )

@router.get("/scans", response_model=list[SecurityScanResponse])
def list_scans(
    artifact_id: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(SecurityScan)
    if artifact_id:
        query = query.filter(SecurityScan.artifact_id == artifact_id)

    scans = query.order_by(SecurityScan.scanned_at.desc()).offset(offset).limit(limit).all()
    results = []
    for sc in scans:
        results.append(
            SecurityScanResponse(
                id=sc.id,
                artifact_id=sc.artifact_id,
                artifact_name=sc.artifact.name if sc.artifact else None,
                scanner_name=sc.scanner_name,
                status=sc.status,
                critical_count=sc.critical_count,
                high_count=sc.high_count,
                medium_count=sc.medium_count,
                low_count=sc.low_count,
                unknown_count=sc.unknown_count,
                findings=[SecurityFindingResponse.model_validate(f) for f in sc.findings],
                scanned_at=sc.scanned_at
            )
        )
    return results

@router.get("/findings", response_model=list[SecurityFindingResponse])
def list_findings(
    severity: str | None = None,
    artifact_id: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(SecurityFinding)
    if severity:
        query = query.filter(SecurityFinding.severity == severity.upper())
    if artifact_id:
        query = query.filter(SecurityFinding.artifact_id == artifact_id)
    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            (SecurityFinding.vulnerability_id.ilike(s)) |
            (SecurityFinding.package_name.ilike(s)) |
            (SecurityFinding.title.ilike(s))
        )

    findings = query.order_by(SecurityFinding.severity.desc()).offset(offset).limit(limit).all()
    return [SecurityFindingResponse.model_validate(f) for f in findings]

@router.get("/dashboard")
def get_security_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_findings = db.query(SecurityFinding).count()
    critical_findings = db.query(SecurityFinding).filter(SecurityFinding.severity == "CRITICAL").count()
    high_findings = db.query(SecurityFinding).filter(SecurityFinding.severity == "HIGH").count()
    medium_findings = db.query(SecurityFinding).filter(SecurityFinding.severity == "MEDIUM").count()
    low_findings = db.query(SecurityFinding).filter(SecurityFinding.severity == "LOW").count()

    total_scans = db.query(SecurityScan).count()
    latest_scans = db.query(SecurityScan).order_by(SecurityScan.scanned_at.desc()).limit(5).all()

    recent_scans_data = []
    for sc in latest_scans:
        recent_scans_data.append({
            "id": sc.id,
            "artifact_id": sc.artifact_id,
            "artifact_name": sc.artifact.name if sc.artifact else "Unknown",
            "scanner": sc.scanner_name,
            "status": sc.status,
            "critical": sc.critical_count,
            "high": sc.high_count,
            "medium": sc.medium_count,
            "low": sc.low_count,
            "scanned_at": sc.scanned_at.isoformat()
        })

    return {
        "total_findings": total_findings,
        "critical_count": critical_findings,
        "high_count": high_findings,
        "medium_count": medium_findings,
        "low_count": low_findings,
        "total_scans": total_scans,
        "scanner_available": security_service._is_trivy_available(),
        "scanner_name": "Trivy CLI" if security_service._is_trivy_available() else "BuildVault Internal Security Engine",
        "recent_scans": recent_scans_data
    }
