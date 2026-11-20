import json
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Sbom, Artifact, User
from app.schemas import SbomResponse, SbomComponent
from app.services.sbom_service import sbom_service
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/sbom", tags=["SBOM Management"])

@router.post("/artifacts/{id}/generate", response_model=SbomResponse)
def generate_sbom(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    sbom = sbom_service.generate_sbom(db, id, actor=current_user.username)
    comps = [SbomComponent(**c) for c in json.loads(sbom.components_json or "[]")]
    
    return SbomResponse(
        id=sbom.id,
        artifact_id=sbom.artifact_id,
        artifact_name=sbom.artifact.name if sbom.artifact else None,
        format=sbom.format,
        version=sbom.version,
        component_count=sbom.component_count,
        components=comps,
        created_at=sbom.created_at
    )

@router.get("/artifacts/{id}", response_model=SbomResponse)
def get_artifact_sbom(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    sbom = db.query(Sbom).filter(Sbom.artifact_id == id).first()
    if not sbom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="SBOM has not been generated for this artifact yet."
        )

    comps = [SbomComponent(**c) for c in json.loads(sbom.components_json or "[]")]
    return SbomResponse(
        id=sbom.id,
        artifact_id=sbom.artifact_id,
        artifact_name=sbom.artifact.name if sbom.artifact else None,
        format=sbom.format,
        version=sbom.version,
        component_count=sbom.component_count,
        components=comps,
        created_at=sbom.created_at
    )

@router.get("/artifacts/{id}/download")
def download_artifact_sbom(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    sbom = db.query(Sbom).filter(Sbom.artifact_id == id).first()
    if not sbom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="SBOM has not been generated for this artifact."
        )

    filename = f"sbom_{sbom.artifact.name if sbom.artifact else 'artifact'}_{sbom.format}.json"
    return Response(
        content=sbom.raw_content,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )

@router.get("/compare")
def compare_sboms(
    base_artifact_id: str,
    target_artifact_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Compare SBOM manifests between two artifacts or versions.
    Returns: added components, removed components, and updated package versions.
    """
    base_sbom = db.query(Sbom).filter(Sbom.artifact_id == base_artifact_id).first()
    target_sbom = db.query(Sbom).filter(Sbom.artifact_id == target_artifact_id).first()

    if not base_sbom or not target_sbom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Both artifacts must have generated SBOMs to perform comparison."
        )

    base_comps = {c["name"]: c for c in json.loads(base_sbom.components_json or "[]")}
    target_comps = {c["name"]: c for c in json.loads(target_sbom.components_json or "[]")}

    added = [c for name, c in target_comps.items() if name not in base_comps]
    removed = [c for name, c in base_comps.items() if name not in target_comps]
    updated = []

    for name, t_comp in target_comps.items():
        if name in base_comps:
            b_comp = base_comps[name]
            if t_comp.get("version") != b_comp.get("version"):
                updated.append({
                    "name": name,
                    "base_version": b_comp.get("version"),
                    "target_version": t_comp.get("version"),
                    "type": t_comp.get("type", "library"),
                    "licenses": t_comp.get("licenses", [])
                })

    return {
        "base_artifact_id": base_artifact_id,
        "target_artifact_id": target_artifact_id,
        "base_component_count": len(base_comps),
        "target_component_count": len(target_comps),
        "added_count": len(added),
        "removed_count": len(removed),
        "updated_count": len(updated),
        "added": added,
        "removed": removed,
        "updated": updated
    }

@router.get("", response_model=list[SbomResponse])
def list_sboms(
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    sboms = db.query(Sbom).order_by(Sbom.created_at.desc()).offset(offset).limit(limit).all()
    results = []
    for s in sboms:
        comps = [SbomComponent(**c) for c in json.loads(s.components_json or "[]")]
        results.append(
            SbomResponse(
                id=s.id,
                artifact_id=s.artifact_id,
                artifact_name=s.artifact.name if s.artifact else None,
                format=s.format,
                version=s.version,
                component_count=s.component_count,
                components=comps,
                created_at=s.created_at
            )
        )
    return results
