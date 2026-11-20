from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Artifact, VerificationRecord, User
from app.schemas import VerificationResponse
from app.services.integrity_service import integrity_service
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/integrity", tags=["Integrity Verification"])

@router.post("/artifacts/{id}/verify", response_model=VerificationResponse)
def verify_stored_artifact(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer", "viewer"]))
):
    """
    Run SHA-256 integrity verification on the physical file stored in the vault.
    """
    return integrity_service.verify_stored_artifact(db, id, actor=current_user.username)

@router.post("/artifacts/{id}/verify-candidate", response_model=VerificationResponse)
async def verify_candidate_tamper(
    id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    """
    Tampering demonstration: verify an uploaded candidate/modified file against the registered artifact fingerprint.
    Does NOT modify the original registered artifact file or hash.
    """
    return await integrity_service.verify_candidate_tamper(db, id, file, actor=current_user.username)

@router.post("/artifacts/{id}/simulate-tamper", response_model=VerificationResponse)
def simulate_tampering_attack(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer", "viewer"]))
):
    """
    Simulate a supply-chain attack or 1-bit mutation directly on the artifact's binary stream.
    Demonstrates instant tamper detection against the registered cryptographic hash.
    Leaves the physical original file untouched on disk.
    """
    return integrity_service.simulate_tampering_attack(db, id, actor=current_user.username)

@router.get("/artifacts/{id}/verification-history")
def get_verification_history(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    records = db.query(VerificationRecord).filter(
        VerificationRecord.artifact_id == id
    ).order_by(VerificationRecord.created_at.desc()).all()

    return [
        {
            "id": r.id,
            "artifact_id": r.artifact_id,
            "original_sha256": r.original_sha256,
            "calculated_sha256": r.calculated_sha256,
            "status": r.status,
            "match": r.status == "verified",
            "verified_by": r.verified_by,
            "candidate_filename": r.candidate_filename,
            "notes": r.notes,
            "created_at": r.created_at.isoformat()
        }
        for r in records
    ]

@router.get("/overview")
def get_integrity_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total = db.query(Artifact).count()
    verified = db.query(Artifact).filter(Artifact.verification_status == "verified").count()
    failed = db.query(Artifact).filter(Artifact.verification_status == "failed").count()
    error = db.query(Artifact).filter(Artifact.verification_status == "error").count()
    pending = db.query(Artifact).filter(Artifact.verification_status == "pending").count()

    recent_verifications = db.query(VerificationRecord).order_by(
        VerificationRecord.created_at.desc()
    ).limit(10).all()

    recent_records = []
    for r in recent_verifications:
        art = r.artifact
        recent_records.append({
            "id": r.id,
            "artifact_id": r.artifact_id,
            "artifact_name": art.name if art else "Unknown",
            "version": art.version if art else "",
            "status": r.status,
            "original_sha256": r.original_sha256,
            "calculated_sha256": r.calculated_sha256,
            "candidate_filename": r.candidate_filename,
            "verified_by": r.verified_by,
            "notes": r.notes,
            "created_at": r.created_at.isoformat()
        })

    return {
        "total_artifacts": total,
        "verified_count": verified,
        "failed_count": failed,
        "error_count": error,
        "pending_count": pending,
        "integrity_rate_percent": round((verified / total * 100) if total > 0 else 100.0, 1),
        "recent_verifications": recent_records
    }
