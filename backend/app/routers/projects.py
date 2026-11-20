import re
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Project, Artifact, Build, CiToken, User
from app.schemas import (
    ProjectCreate, ProjectUpdate, ProjectResponse,
    CiTokenCreate, CiTokenCreatedResponse, CiTokenResponse
)
from app.utils.dependencies import get_current_user, require_role, get_client_ip
from app.utils.security import generate_ci_token
from app.services.audit_service import audit_service

router = APIRouter(prefix="/api/projects", tags=["Projects"])

def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r'[^\w\s-]', '', text)
    return re.sub(r'[-\s]+', '-', text)

@router.get("", response_model=list[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    results = []
    for p in projects:
        artifact_count = db.query(Artifact).filter(Artifact.project_id == p.id).count()
        build_count = db.query(Build).filter(Build.project_id == p.id).count()
        results.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                slug=p.slug,
                description=p.description,
                repository_url=p.repository_url,
                repository_provider=p.repository_provider,
                default_branch=p.default_branch,
                artifact_count=artifact_count,
                build_count=build_count,
                created_at=p.created_at,
                updated_at=p.updated_at
            )
        )
    return results

@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    req: ProjectCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    slug = req.slug or slugify(req.name)
    existing = db.query(Project).filter((Project.slug == slug) | (Project.name == req.name)).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Project with this name or slug already exists")

    project = Project(
        name=req.name,
        slug=slug,
        description=req.description,
        repository_url=req.repository_url,
        repository_provider=req.repository_provider,
        default_branch=req.default_branch
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    audit_service.log(
        db=db,
        action="create_project",
        resource="project",
        resource_id=project.id,
        actor=current_user.username,
        details={"name": project.name, "slug": project.slug},
        ip_address=get_client_ip(request)
    )

    return ProjectResponse(
        id=project.id,
        name=project.name,
        slug=project.slug,
        description=project.description,
        repository_url=project.repository_url,
        repository_provider=project.repository_provider,
        default_branch=project.default_branch,
        artifact_count=0,
        build_count=0,
        created_at=project.created_at,
        updated_at=project.updated_at
    )

@router.get("/{id}", response_model=ProjectResponse)
def get_project(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter((Project.id == id) | (Project.slug == id)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    artifact_count = db.query(Artifact).filter(Artifact.project_id == project.id).count()
    build_count = db.query(Build).filter(Build.project_id == project.id).count()

    return ProjectResponse(
        id=project.id,
        name=project.name,
        slug=project.slug,
        description=project.description,
        repository_url=project.repository_url,
        repository_provider=project.repository_provider,
        default_branch=project.default_branch,
        artifact_count=artifact_count,
        build_count=build_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )

@router.put("/{id}", response_model=ProjectResponse)
def update_project(
    id: str,
    req: ProjectUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    project = db.query(Project).filter((Project.id == id) | (Project.slug == id)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    if req.name is not None:
        project.name = req.name
    if req.description is not None:
        project.description = req.description
    if req.repository_url is not None:
        project.repository_url = req.repository_url
    if req.repository_provider is not None:
        project.repository_provider = req.repository_provider
    if req.default_branch is not None:
        project.default_branch = req.default_branch

    db.commit()
    db.refresh(project)

    audit_service.log(
        db=db,
        action="update_project",
        resource="project",
        resource_id=project.id,
        actor=current_user.username,
        details={"name": project.name},
        ip_address=get_client_ip(request)
    )

    artifact_count = db.query(Artifact).filter(Artifact.project_id == project.id).count()
    build_count = db.query(Build).filter(Build.project_id == project.id).count()

    return ProjectResponse(
        id=project.id,
        name=project.name,
        slug=project.slug,
        description=project.description,
        repository_url=project.repository_url,
        repository_provider=project.repository_provider,
        default_branch=project.default_branch,
        artifact_count=artifact_count,
        build_count=build_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )

@router.delete("/{id}")
def delete_project(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"]))
):
    project = db.query(Project).filter((Project.id == id) | (Project.slug == id)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    project_name = project.name
    project_id = project.id
    db.delete(project)
    db.commit()

    audit_service.log(
        db=db,
        action="delete_project",
        resource="project",
        resource_id=project_id,
        actor=current_user.username,
        details={"name": project_name},
        ip_address=get_client_ip(request)
    )

    return {"message": f"Project '{project_name}' deleted successfully"}

# CI Token Management for Projects
@router.get("/{id}/ci-tokens", response_model=list[CiTokenResponse])
def list_ci_tokens(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    project = db.query(Project).filter((Project.id == id) | (Project.slug == id)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    return db.query(CiToken).filter(CiToken.project_id == project.id).order_by(CiToken.created_at.desc()).all()

@router.post("/{id}/ci-tokens", response_model=CiTokenCreatedResponse, status_code=status.HTTP_201_CREATED)
def create_ci_token(
    id: str,
    req: CiTokenCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    project = db.query(Project).filter((Project.id == id) | (Project.slug == id)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    raw_token, prefix, token_hash = generate_ci_token()
    token_record = CiToken(
        project_id=project.id,
        name=req.name,
        token_hash=token_hash,
        token_prefix=prefix,
        is_active=True
    )
    db.add(token_record)
    db.commit()
    db.refresh(token_record)

    audit_service.log(
        db=db,
        action="create_ci_token",
        resource="ci_token",
        resource_id=token_record.id,
        actor=current_user.username,
        details={"project_id": project.id, "token_name": req.name, "prefix": prefix},
        ip_address=get_client_ip(request)
    )

    return CiTokenCreatedResponse(
        id=token_record.id,
        project_id=project.id,
        name=token_record.name,
        token=raw_token,
        token_prefix=prefix,
        created_at=token_record.created_at
    )

@router.delete("/{id}/ci-tokens/{token_id}")
def revoke_ci_token(
    id: str,
    token_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "developer"]))
):
    token_record = db.query(CiToken).filter(CiToken.id == token_id, CiToken.project_id == id).first()
    if not token_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="CI Token not found")

    token_name = token_record.name
    db.delete(token_record)
    db.commit()

    audit_service.log(
        db=db,
        action="revoke_ci_token",
        resource="ci_token",
        resource_id=token_id,
        actor=current_user.username,
        details={"token_name": token_name},
        ip_address=get_client_ip(request)
    )

    return {"message": f"CI Token '{token_name}' revoked successfully"}
