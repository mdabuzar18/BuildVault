import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Build, Project, Artifact, Provenance, User
from app.schemas import BuildCreate, BuildResponse, ProvenanceResponse
from app.utils.dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/builds", tags=["Builds & Provenance"])

@router.get("", response_model=list[BuildResponse])
def list_builds(
    project_id: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Build)
    if project_id:
        query = query.filter(Build.project_id == project_id)

    builds = query.order_by(Build.started_at.desc()).offset(offset).limit(limit).all()
    results = []
    for b in builds:
        p_name = b.project.name if b.project else "Unknown"
        results.append(
            BuildResponse(
                id=b.id,
                project_id=b.project_id,
                project_name=p_name,
                build_number=b.build_number,
                pipeline_name=b.pipeline_name,
                ci_provider=b.ci_provider,
                commit_sha=b.commit_sha,
                branch=b.branch,
                tag=b.tag,
                builder_identity=b.builder_identity,
                status=b.status,
                started_at=b.started_at,
                completed_at=b.completed_at
            )
        )
    return results

@router.post("", response_model=BuildResponse, status_code=status.HTTP_201_CREATED)
def create_build(
    req: BuildCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    build = Build(
        project_id=project.id,
        build_number=req.build_number,
        pipeline_name=req.pipeline_name,
        ci_provider=req.ci_provider,
        commit_sha=req.commit_sha,
        branch=req.branch,
        tag=req.tag,
        builder_identity=req.builder_identity,
        status=req.status,
        raw_metadata_json=json.dumps(req.raw_metadata or {})
    )
    db.add(build)
    db.commit()
    db.refresh(build)

    return BuildResponse(
        id=build.id,
        project_id=build.project_id,
        project_name=project.name,
        build_number=build.build_number,
        pipeline_name=build.pipeline_name,
        ci_provider=build.ci_provider,
        commit_sha=build.commit_sha,
        branch=build.branch,
        tag=build.tag,
        builder_identity=build.builder_identity,
        status=build.status,
        started_at=build.started_at,
        completed_at=build.completed_at
    )

@router.get("/{id}")
def get_build_detail(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    build = db.query(Build).filter(Build.id == id).first()
    if not build:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Build not found")

    artifacts = db.query(Artifact).filter(Artifact.build_id == build.id).all()
    art_list = [
        {
            "id": a.id,
            "name": a.name,
            "version": a.version,
            "file_name": a.file_name,
            "file_size": a.file_size,
            "sha256": a.sha256,
            "verification_status": a.verification_status,
            "release_stage": a.release_stage
        }
        for a in artifacts
    ]

    return {
        "id": build.id,
        "project_id": build.project_id,
        "project_name": build.project.name if build.project else "Unknown",
        "build_number": build.build_number,
        "pipeline_name": build.pipeline_name,
        "ci_provider": build.ci_provider,
        "commit_sha": build.commit_sha,
        "branch": build.branch,
        "tag": build.tag,
        "builder_identity": build.builder_identity,
        "status": build.status,
        "started_at": build.started_at.isoformat(),
        "completed_at": build.completed_at.isoformat(),
        "artifacts": art_list,
        "raw_metadata": json.loads(build.raw_metadata_json or "{}")
    }

@router.get("/artifacts/{id}/provenance", response_model=ProvenanceResponse)
def get_artifact_provenance(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    provenance = db.query(Provenance).filter(Provenance.artifact_id == id).first()
    if not provenance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provenance not found for this artifact")

    return ProvenanceResponse.model_validate(provenance)
