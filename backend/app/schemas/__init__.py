from datetime import datetime
from pydantic import BaseModel, Field
from typing import Any

# ================= Auth Schemas =================
class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    role: str = "developer"

class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class LoginRequest(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# ================= Project Schemas =================
class ProjectCreate(BaseModel):
    name: str
    slug: str | None = None
    description: str = ""
    repository_url: str = ""
    repository_provider: str = "github"
    default_branch: str = "main"

class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    repository_url: str | None = None
    repository_provider: str | None = None
    default_branch: str | None = None

class ProjectResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: str
    repository_url: str
    repository_provider: str
    default_branch: str
    artifact_count: int = 0
    build_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# ================= Artifact Schemas =================
class ArtifactResponse(BaseModel):
    id: str
    project_id: str
    project_name: str | None = None
    name: str
    version: str
    file_name: str
    file_type: str
    file_size: int
    sha256: str
    verification_status: str
    release_stage: str
    is_archived: bool
    build_id: str | None = None
    commit_sha: str | None = None
    branch: str | None = None
    ci_source: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ArtifactDetailResponse(ArtifactResponse):
    release_notes: str
    metadata_json: str
    provenance: dict[str, Any] | None = None
    verifications: list[dict[str, Any]] = []
    sboms: list[dict[str, Any]] = []
    scans: list[dict[str, Any]] = []
    releases: list[dict[str, Any]] = []

# ================= Verification Schemas =================
class VerificationResponse(BaseModel):
    record_id: str
    artifact_id: str
    artifact_name: str
    version: str
    original_sha256: str
    calculated_sha256: str
    status: str
    match: bool
    notes: str
    timestamp: str

# ================= Build & Provenance Schemas =================
class BuildCreate(BaseModel):
    project_id: str
    build_number: int
    pipeline_name: str = "build"
    ci_provider: str = "github_actions"
    commit_sha: str = ""
    branch: str = "main"
    tag: str = ""
    builder_identity: str = "runner"
    status: str = "success"
    raw_metadata: dict[str, Any] | None = None

class BuildResponse(BaseModel):
    id: str
    project_id: str
    project_name: str | None = None
    build_number: int
    pipeline_name: str
    ci_provider: str
    commit_sha: str
    branch: str
    tag: str
    builder_identity: str
    status: str
    started_at: datetime
    completed_at: datetime

    class Config:
        from_attributes = True

class ProvenanceResponse(BaseModel):
    id: str
    artifact_id: str
    build_id: str | None = None
    repository_url: str
    repository_name: str
    commit_sha: str
    branch: str
    tag: str
    build_number: str
    ci_workflow: str
    ci_provider: str
    builder_identity: str
    build_timestamp: datetime
    is_ci_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True

# ================= CI Token Schemas =================
class CiTokenCreate(BaseModel):
    project_id: str
    name: str

class CiTokenCreatedResponse(BaseModel):
    id: str
    project_id: str
    name: str
    token: str  # Secret shown only once
    token_prefix: str
    created_at: datetime

class CiTokenResponse(BaseModel):
    id: str
    project_id: str
    name: str
    token_prefix: str
    is_active: bool
    last_used_at: datetime | None = None
    created_at: datetime

    class Config:
        from_attributes = True

# ================= SBOM Schemas =================
class SbomComponent(BaseModel):
    name: str
    version: str
    type: str = "library"
    purl: str = ""
    licenses: list[str] = []

class SbomResponse(BaseModel):
    id: str
    artifact_id: str
    artifact_name: str | None = None
    format: str
    version: str
    component_count: int
    components: list[SbomComponent] = []
    created_at: datetime

    class Config:
        from_attributes = True

# ================= Security Schemas =================
class SecurityFindingResponse(BaseModel):
    id: str
    scan_id: str
    artifact_id: str
    vulnerability_id: str
    package_name: str
    installed_version: str
    fixed_version: str
    severity: str
    title: str
    description: str
    cvss_score: str
    primary_url: str

    class Config:
        from_attributes = True

class SecurityScanResponse(BaseModel):
    id: str
    artifact_id: str
    artifact_name: str | None = None
    scanner_name: str
    status: str
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    unknown_count: int
    findings: list[SecurityFindingResponse] = []
    scanned_at: datetime

    class Config:
        from_attributes = True

# ================= Release Schemas =================
class PromoteRequest(BaseModel):
    target_environment: str = Field(pattern="^(development|staging|production)$")
    notes: str = ""
    force: bool = False

class ReleaseResponse(BaseModel):
    id: str
    project_id: str
    project_name: str | None = None
    artifact_id: str
    artifact_name: str | None = None
    version: str
    environment: str
    status: str
    release_notes: str
    created_by: str
    created_at: datetime

    class Config:
        from_attributes = True

class ReleasePolicyResponse(BaseModel):
    id: str
    name: str
    description: str
    is_active: bool
    require_integrity_verified: bool
    require_provenance: bool
    require_sbom: bool
    max_critical_vulns: int
    max_high_vulns: int
    require_registered_project: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ReleasePolicyUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_active: bool | None = None
    require_integrity_verified: bool | None = None
    require_provenance: bool | None = None
    require_sbom: bool | None = None
    max_critical_vulns: int | None = None
    max_high_vulns: int | None = None
    require_registered_project: bool | None = None

# ================= Audit Schemas =================
class AuditLogResponse(BaseModel):
    id: str
    actor: str
    action: str
    resource: str
    resource_id: str
    status: str
    details_json: str
    ip_address: str
    timestamp: datetime

    class Config:
        from_attributes = True

# ================= Storage Schemas =================
class StorageOverviewResponse(BaseModel):
    total_disk_bytes: int
    free_disk_bytes: int
    buildvault_storage_bytes: int
    artifact_files_count: int
    by_project: list[dict[str, Any]]
    by_file_type: list[dict[str, Any]]
    largest_artifacts: list[dict[str, Any]]
    archived_count: int

# ================= Dashboard Schemas =================
class DashboardStatsResponse(BaseModel):
    total_projects: int
    total_artifacts: int
    verified_artifacts: int
    integrity_failures: int
    pending_releases: int
    storage_usage_bytes: int
    security_findings_total: int
    uploads_over_time: list[dict[str, Any]]
    verification_trends: list[dict[str, Any]]
    security_severity_distribution: list[dict[str, Any]]
    artifact_types: list[dict[str, Any]]
    recent_activity: list[dict[str, Any]]
