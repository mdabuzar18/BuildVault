import json
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Artifact, Project, Build, Provenance, VerificationRecord, CiToken
from app.schemas import ArtifactResponse, BuildResponse
from app.services.storage_service import storage_service
from app.services.audit_service import audit_service
from app.utils.dependencies import verify_ci_token, get_client_ip

router = APIRouter(prefix="/api/ci", tags=["CI Integration"])

def detect_file_type(filename: str) -> str:
    name = filename.lower()
    if name.endswith(".tar.gz") or name.endswith(".tgz"):
        return "tar.gz"
    ext = Path(filename).suffix.lstrip(".").lower()
    return ext or "binary"

@router.post("/artifacts/upload", response_model=ArtifactResponse, status_code=status.HTTP_201_CREATED)
async def ci_upload_artifact(
    request: Request,
    file: UploadFile = File(...),
    name: str = Form(...),
    version: str = Form(...),
    commit_sha: str = Form(...),
    branch: str = Form("main"),
    tag: str = Form(""),
    build_number: int = Form(1),
    pipeline_name: str = Form("ci-pipeline"),
    ci_provider: str = Form("github_actions"),
    builder_identity: str = Form("self-hosted-runner"),
    release_notes: str = Form("Automated build from CI runner"),
    db: Session = Depends(get_db),
    ci_token: CiToken = Depends(verify_ci_token)
):
    project = db.query(Project).filter(Project.id == ci_token.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project linked to CI token not found")

    file_type = detect_file_type(file.filename or "artifact.bin")

    # Stream artifact to disk and compute SHA-256 in real time
    storage_path, sha256_hash, file_size = await storage_service.save_stream(file)

    # Find or create corresponding build record
    build = db.query(Build).filter(
        Build.project_id == project.id,
        Build.commit_sha == commit_sha,
        Build.build_number == build_number
    ).first()

    if not build:
        build = Build(
            project_id=project.id,
            build_number=build_number,
            pipeline_name=pipeline_name,
            ci_provider=ci_provider,
            commit_sha=commit_sha,
            branch=branch,
            tag=tag,
            builder_identity=builder_identity,
            status="success"
        )
        db.add(build)
        db.flush()

    artifact = Artifact(
        project_id=project.id,
        name=name.strip(),
        version=version.strip(),
        file_name=file.filename or f"{name}.{file_type}",
        file_type=file_type,
        file_size=file_size,
        storage_path=storage_path,
        sha256=sha256_hash,
        verification_status="verified",
        release_stage="development",
        is_archived=False,
        build_id=build.id,
        commit_sha=commit_sha,
        branch=branch,
        ci_source=f"ci:{ci_provider}",
        release_notes=release_notes.strip(),
        metadata_json=json.dumps({
            "ci_token_prefix": ci_token.token_prefix,
            "pipeline": pipeline_name,
            "builder": builder_identity
        })
    )
    db.add(artifact)
    db.flush()

    # Create verification record matching registration
    record = VerificationRecord(
        artifact_id=artifact.id,
        original_sha256=sha256_hash,
        calculated_sha256=sha256_hash,
        status="verified",
        verified_by=f"ci-token:{ci_token.token_prefix}",
        notes="Automated CI registration verification passed."
    )
    db.add(record)

    # Provenance record with is_ci_verified = True
    prov = Provenance(
        artifact_id=artifact.id,
        build_id=build.id,
        repository_url=project.repository_url,
        repository_name=project.name,
        commit_sha=commit_sha,
        branch=branch,
        tag=tag,
        build_number=str(build_number),
        ci_workflow=pipeline_name,
        ci_provider=ci_provider,
        builder_identity=builder_identity,
        is_ci_verified=True,
        verification_details_json=json.dumps({"ci_token_id": ci_token.id, "ci_token_name": ci_token.name})
    )
    db.add(prov)

    db.commit()
    db.refresh(artifact)

    audit_service.log(
        db=db,
        action="ci_upload_artifact",
        resource="artifact",
        resource_id=artifact.id,
        actor=f"ci:{ci_token.name}",
        details={
            "name": artifact.name,
            "version": artifact.version,
            "sha256": artifact.sha256,
            "commit_sha": commit_sha,
            "ci_verified": True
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

@router.post("/builds", response_model=BuildResponse, status_code=status.HTTP_201_CREATED)
def ci_register_build(
    build_number: int = Form(...),
    pipeline_name: str = Form("build"),
    ci_provider: str = Form("github_actions"),
    commit_sha: str = Form(...),
    branch: str = Form("main"),
    tag: str = Form(""),
    builder_identity: str = Form("runner"),
    status_str: str = Form("success"),
    db: Session = Depends(get_db),
    ci_token: CiToken = Depends(verify_ci_token)
):
    build = Build(
        project_id=ci_token.project_id,
        build_number=build_number,
        pipeline_name=pipeline_name,
        ci_provider=ci_provider,
        commit_sha=commit_sha,
        branch=branch,
        tag=tag,
        builder_identity=builder_identity,
        status=status_str
    )
    db.add(build)
    db.commit()
    db.refresh(build)

    return BuildResponse(
        id=build.id,
        project_id=build.project_id,
        project_name=ci_token.project.name if ci_token.project else "",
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
