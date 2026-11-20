import os
import json
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Artifact, Project, VerificationRecord, Provenance, Sbom, SecurityScan, Release, User
from app.schemas import ArtifactResponse, ArtifactDetailResponse
from app.services.storage_service import storage_service
from app.services.audit_service import audit_service
from app.utils.dependencies import get_current_user, require_role, get_client_ip

router = APIRouter(prefix="/api/artifacts", tags=["Artifact Registry"])

def detect_file_type(filename: str) -> str:
    name = filename.lower()
    if name.endswith(".tar.gz") or name.endswith(".tgz"):
        return "tar.gz"
    ext = Path(filename).suffix.lstrip(".").lower()
    return ext or "binary"

@router.get("", response_model=list[ArtifactResponse])
def list_artifacts(
    project_id: str | None = Query(None),
    verification_status: str | None = Query(None),
    release_stage: str | None = Query(None),
    file_type: str | None = Query(None),
    search: str | None = Query(None),
    include_archived: bool = Query(False),
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Artifact)

    if not include_archived:
        query = query.filter(Artifact.is_archived == False)

    if project_id:
        query = query.filter(Artifact.project_id == project_id)

    if verification_status:
        query = query.filter(Artifact.verification_status == verification_status)

    if release_stage:
        query = query.filter(Artifact.release_stage == release_stage)

    if file_type:
        query = query.filter(Artifact.file_type == file_type)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            (Artifact.name.ilike(s)) |
            (Artifact.version.ilike(s)) |
            (Artifact.file_name.ilike(s)) |
            (Artifact.sha256.ilike(s)) |
            (Artifact.commit_sha.ilike(s))
        )

    artifacts = query.order_by(Artifact.created_at.desc()).offset(offset).limit(limit).all()

    results = []
    for a in artifacts:
        p_name = a.project.name if a.project else "Unknown"
        results.append(
            ArtifactResponse(
                id=a.id,
                project_id=a.project_id,
                project_name=p_name,
                name=a.name,
                version=a.version,
                file_name=a.file_name,
                file_type=a.file_type,
                file_size=a.file_size,
                sha256=a.sha256,
                verification_status=a.verification_status,
                release_stage=a.release_stage,
                is_archived=a.is_archived,
                build_id=a.build_id,
                commit_sha=a.commit_sha,
                branch=a.branch,
                ci_source=a.ci_source,
                created_at=a.created_at,
                updated_at=a.updated_at
            )
        )
    return results

@router.post("", response_model=ArtifactResponse, status_code=status.HTTP_201_CREATED)
@router.post("/upload", response_model=ArtifactResponse, status_code=status.HTTP_201_CREATED)
async def upload_artifact(
    request: Request,
    file: UploadFile = File(...),
    project_id: str = Form(...),
    name: str = Form(...),
    version: str = Form(...),
    commit_sha: str = Form(""),
    branch: str = Form("main"),
    build_id: str = Form(""),
    release_notes: str = Form(""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    file_type = detect_file_type(file.filename or "artifact.bin")
    
    # Stream directly to disk & compute SHA-256 on the fly
    storage_path, sha256_hash, file_size = await storage_service.save_stream(file)
    safe_file_name = storage_service._sanitize_filename(file.filename or f"{name}.{file_type}")

    artifact = Artifact(
        project_id=project.id,
        name=name.strip(),
        version=version.strip(),
        file_name=safe_file_name,
        file_type=file_type,
        file_size=file_size,
        storage_path=storage_path,
        sha256=sha256_hash,
        verification_status="verified",  # Fresh upload with freshly computed SHA-256 is initially verified
        release_stage="development",
        is_archived=False,
        build_id=build_id.strip() or None,
        commit_sha=commit_sha.strip() or None,
        branch=branch.strip() or "main",
        ci_source="manual",
        release_notes=release_notes.strip(),
        metadata_json=json.dumps({"original_filename": file.filename, "uploaded_by": current_user.username})
    )
    db.add(artifact)
    db.flush()

    # Create initial verification record matching the registration calculation
    record = VerificationRecord(
        artifact_id=artifact.id,
        original_sha256=sha256_hash,
        calculated_sha256=sha256_hash,
        status="verified",
        verified_by=current_user.username,
        notes="Initial registration verification passed during stream upload."
    )
    db.add(record)

    # If provenance details provided, create provenance record
    if commit_sha or project.repository_url:
        prov = Provenance(
            artifact_id=artifact.id,
            build_id=build_id or None,
            repository_url=project.repository_url,
            repository_name=project.name,
            commit_sha=commit_sha,
            branch=branch,
            tag=version,
            build_number=build_id or "1",
            ci_workflow="manual_upload",
            ci_provider="manual",
            builder_identity=current_user.username,
            is_ci_verified=False
        )
        db.add(prov)

    db.commit()
    db.refresh(artifact)

    audit_service.log(
        db=db,
        action="upload_artifact",
        resource="artifact",
        resource_id=artifact.id,
        actor=current_user.username,
        details={
            "name": artifact.name,
            "version": artifact.version,
            "sha256": artifact.sha256,
            "size": artifact.file_size
        },
        ip_address=get_client_ip(request)
    )

    return ArtifactResponse(
        id=artifact.id,
        project_id=artifact.project_id,
        project_name=project.name,
        name=artifact.name,
        version=artifact.version,
        file_name=artifact.file_name,
        file_type=artifact.file_type,
        file_size=artifact.file_size,
        sha256=artifact.sha256,
        verification_status=artifact.verification_status,
        release_stage=artifact.release_stage,
        is_archived=artifact.is_archived,
        build_id=artifact.build_id,
        commit_sha=artifact.commit_sha,
        branch=artifact.branch,
        ci_source=artifact.ci_source,
        created_at=artifact.created_at,
        updated_at=artifact.updated_at
    )

@router.get("/{id}", response_model=ArtifactDetailResponse)
def get_artifact(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    artifact = db.query(Artifact).filter(Artifact.id == id).first()
    if not artifact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

    p_name = artifact.project.name if artifact.project else "Unknown"

    # Build provenance payload
    prov_dict = None
    if artifact.provenance:
        prov_dict = {
            "id": artifact.provenance.id,
            "repository_url": artifact.provenance.repository_url,
            "repository_name": artifact.provenance.repository_name,
            "commit_sha": artifact.provenance.commit_sha,
            "branch": artifact.provenance.branch,
            "tag": artifact.provenance.tag,
            "build_number": artifact.provenance.build_number,
            "ci_workflow": artifact.provenance.ci_workflow,
            "ci_provider": artifact.provenance.ci_provider,
            "builder_identity": artifact.provenance.builder_identity,
            "is_ci_verified": artifact.provenance.is_ci_verified,
            "build_timestamp": artifact.provenance.build_timestamp.isoformat()
        }

    # Verifications
    verifications_list = [
        {
            "id": v.id,
            "original_sha256": v.original_sha256,
            "calculated_sha256": v.calculated_sha256,
            "status": v.status,
            "verified_by": v.verified_by,
            "candidate_filename": v.candidate_filename,
            "notes": v.notes,
            "created_at": v.created_at.isoformat()
        }
        for v in artifact.verifications
    ]

    # SBOMs
    sboms_list = [
        {
            "id": s.id,
            "format": s.format,
            "version": s.version,
            "component_count": s.component_count,
            "created_at": s.created_at.isoformat()
        }
        for s in artifact.sboms
    ]

    # Scans
    scans_list = [
        {
            "id": sc.id,
            "scanner_name": sc.scanner_name,
            "status": sc.status,
            "critical_count": sc.critical_count,
            "high_count": sc.high_count,
            "medium_count": sc.medium_count,
            "low_count": sc.low_count,
            "findings_count": len(sc.findings),
            "scanned_at": sc.scanned_at.isoformat()
        }
        for sc in artifact.scans
    ]

    # Releases
    releases_list = [
        {
            "id": r.id,
            "version": r.version,
            "environment": r.environment,
            "status": r.status,
            "release_notes": r.release_notes,
            "created_by": r.created_by,
            "created_at": r.created_at.isoformat()
        }
        for r in artifact.releases
    ]

    return ArtifactDetailResponse(
        id=artifact.id,
        project_id=artifact.project_id,
        project_name=p_name,
        name=artifact.name,
        version=artifact.version,
        file_name=artifact.file_name,
        file_type=artifact.file_type,
        file_size=artifact.file_size,
        sha256=artifact.sha256,
        verification_status=artifact.verification_status,
        release_stage=artifact.release_stage,
        is_archived=artifact.is_archived,
        build_id=artifact.build_id,
        commit_sha=artifact.commit_sha,
        branch=artifact.branch,
        ci_source=artifact.ci_source,
        release_notes=artifact.release_notes,
        metadata_json=artifact.metadata_json,
        provenance=prov_dict,
        verifications=verifications_list,
        sboms=sboms_list,
        scans=scans_list,
        releases=releases_list,
        created_at=artifact.created_at,
        updated_at=artifact.updated_at
    )

@router.get("/{id}/download")
def download_artifact(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    artifact = db.query(Artifact).filter(Artifact.id == id).first()
    if not artifact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

    file_path = storage_service.get_file_path(artifact.storage_path)

    audit_service.log(
        db=db,
        action="download_artifact",
        resource="artifact",
        resource_id=artifact.id,
        actor=current_user.username,
        details={"name": artifact.name, "filename": artifact.file_name},
        ip_address=get_client_ip(request)
    )

    return FileResponse(
        path=str(file_path),
        filename=artifact.file_name,
        media_type="application/octet-stream"
    )

@router.post("/{id}/archive")
def archive_artifact(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    artifact = db.query(Artifact).filter(Artifact.id == id).first()
    if not artifact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

    artifact.is_archived = not artifact.is_archived
    db.commit()

    audit_service.log(
        db=db,
        action="archive_artifact" if artifact.is_archived else "unarchive_artifact",
        resource="artifact",
        resource_id=artifact.id,
        actor=current_user.username,
        details={"is_archived": artifact.is_archived},
        ip_address=get_client_ip(request)
    )

    return {"message": f"Artifact '{artifact.name}' {'archived' if artifact.is_archived else 'restored'}"}

@router.delete("/{id}")
def delete_artifact(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"]))
):
    artifact = db.query(Artifact).filter(Artifact.id == id).first()
    if not artifact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

    # Guard: Check if an active production release references this artifact
    active_prod = db.query(Release).filter(
        Release.artifact_id == artifact.id,
        Release.environment == "production",
        Release.status == "active"
    ).first()
    if active_prod:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete artifact currently deployed as an active Production Release. Supercede or archive it first."
        )

    # Delete physical file
    storage_service.delete_file(artifact.storage_path)
    
    art_name = artifact.name
    art_id = artifact.id
    db.delete(artifact)
    db.commit()

    audit_service.log(
        db=db,
        action="delete_artifact",
        resource="artifact",
        resource_id=art_id,
        actor=current_user.username,
        details={"name": art_name},
        ip_address=get_client_ip(request)
    )

    return {"message": f"Artifact '{art_name}' deleted successfully"}
