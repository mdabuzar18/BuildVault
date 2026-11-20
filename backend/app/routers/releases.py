import json
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Release, ReleasePromotion, ReleasePolicy, Artifact, Project, User
from app.schemas import (
    ReleaseResponse, ReleasePolicyResponse, ReleasePolicyUpdate, PromoteRequest
)
from app.services.release_policy_engine import release_policy_engine
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/releases", tags=["Release Management"])

@router.get("", response_model=list[ReleaseResponse])
def list_releases(
    project_id: str | None = None,
    environment: str | None = None,
    status_str: str | None = Query(None, alias="status"),
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Release)
    if project_id:
        query = query.filter(Release.project_id == project_id)
    if environment:
        query = query.filter(Release.environment == environment)
    if status_str:
        query = query.filter(Release.status == status_str)

    releases = query.order_by(Release.created_at.desc()).offset(offset).limit(limit).all()
    results = []
    for r in releases:
        p_name = r.project.name if r.project else "Unknown"
        a_name = r.artifact.name if r.artifact else "Unknown"
        results.append(
            ReleaseResponse(
                id=r.id,
                project_id=r.project_id,
                project_name=p_name,
                artifact_id=r.artifact_id,
                artifact_name=a_name,
                version=r.version,
                environment=r.environment,
                status=r.status,
                release_notes=r.release_notes,
                created_by=r.created_by,
                created_at=r.created_at
            )
        )
    return results

@router.get("/artifacts/{id}/eligibility")
def check_promotion_eligibility(
    id: str,
    target_environment: str = Query("staging", pattern="^(development|staging|production)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Evaluate whether an artifact satisfies configured release policies for the target environment."""
    return release_policy_engine.evaluate_artifact_for_release(db, id, target_environment)

@router.post("/artifacts/{id}/promote")
def promote_artifact(
    id: str,
    req: PromoteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    """
    Promote an artifact to Development, Staging, or Production.
    Validates integrity, provenance, SBOM, and security vulnerability policies.
    """
    promotion = release_policy_engine.promote_artifact(
        db=db,
        artifact_id=id,
        target_environment=req.target_environment,
        notes=req.notes,
        actor=current_user.username,
        force=req.force if current_user.role == "admin" else False
    )

    return {
        "id": promotion.id,
        "release_id": promotion.release_id,
        "artifact_id": promotion.artifact_id,
        "from_environment": promotion.from_environment,
        "to_environment": promotion.to_environment,
        "environment": promotion.to_environment,
        "status": promotion.status,
        "notes": promotion.notes,
        "promoted_by": promotion.promoted_by,
        "promoted_at": promotion.promoted_at.isoformat()
    }

@router.post("/{id}/promote")
def promote_release_or_artifact(
    id: str,
    req: PromoteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    rel = db.query(Release).filter(Release.id == id).first()
    art_id = rel.artifact_id if rel else id
    return promote_artifact(id=art_id, req=req, db=db, current_user=current_user)

@router.get("/promotions")
def list_promotions(
    artifact_id: str | None = None,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ReleasePromotion)
    if artifact_id:
        query = query.filter(ReleasePromotion.artifact_id == artifact_id)

    promotions = query.order_by(ReleasePromotion.promoted_at.desc()).limit(limit).all()
    results = []
    for p in promotions:
        eval_data = json.loads(p.policy_evaluation_json or "{}")
        results.append({
            "id": p.id,
            "release_id": p.release_id,
            "artifact_id": p.artifact_id,
            "from_environment": p.from_environment,
            "to_environment": p.to_environment,
            "status": p.status,
            "promoted_by": p.promoted_by,
            "notes": p.notes,
            "promoted_at": p.promoted_at.isoformat(),
            "policy_evaluation": eval_data
        })
    return results

@router.get("/policies", response_model=list[ReleasePolicyResponse])
def list_policies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    policies = db.query(ReleasePolicy).all()
    if not policies:
        # Create default enterprise policy
        default_p = ReleasePolicy(
            name="Production Gate Policy",
            description="Enforces SHA-256 integrity verification, provenance, and zero critical vulnerabilities",
            is_active=True,
            require_integrity_verified=True,
            require_provenance=True,
            require_sbom=False,
            max_critical_vulns=0,
            max_high_vulns=2,
            require_registered_project=True
        )
        db.add(default_p)
        db.commit()
        db.refresh(default_p)
        policies = [default_p]

    return [ReleasePolicyResponse.model_validate(p) for p in policies]

@router.put("/policies/{id}", response_model=ReleasePolicyResponse)
def update_policy(
    id: str,
    req: ReleasePolicyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"]))
):
    policy = db.query(ReleasePolicy).filter(ReleasePolicy.id == id).first()
    if not policy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy not found")

    if req.name is not None:
        policy.name = req.name
    if req.description is not None:
        policy.description = req.description
    if req.is_active is not None:
        policy.is_active = req.is_active
    if req.require_integrity_verified is not None:
        policy.require_integrity_verified = req.require_integrity_verified
    if req.require_provenance is not None:
        policy.require_provenance = req.require_provenance
    if req.require_sbom is not None:
        policy.require_sbom = req.require_sbom
    if req.max_critical_vulns is not None:
        policy.max_critical_vulns = req.max_critical_vulns
    if req.max_high_vulns is not None:
        policy.max_high_vulns = req.max_high_vulns
    if req.require_registered_project is not None:
        policy.require_registered_project = req.require_registered_project

    db.commit()
    db.refresh(policy)
    return ReleasePolicyResponse.model_validate(policy)
