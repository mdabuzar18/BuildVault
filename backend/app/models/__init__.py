import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, BigInteger, Boolean, Text, DateTime, ForeignKey, Index
)
from sqlalchemy.orm import relationship
from app.database import Base

def utcnow():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String(64), unique=True, nullable=False, index=True)
    email = Column(String(128), unique=True, nullable=False, index=True)
    hashed_password = Column(String(256), nullable=False)
    role = Column(String(32), default="developer", nullable=False)  # admin, developer, viewer
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(128), nullable=False, index=True)
    slug = Column(String(128), unique=True, nullable=False, index=True)
    description = Column(Text, default="", nullable=False)
    repository_url = Column(String(256), default="", nullable=False)
    repository_provider = Column(String(64), default="github", nullable=False)  # github, gitlab, local
    default_branch = Column(String(64), default="main", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    artifacts = relationship("Artifact", back_populates="project", cascade="all, delete-orphan")
    builds = relationship("Build", back_populates="project", cascade="all, delete-orphan")
    ci_tokens = relationship("CiToken", back_populates="project", cascade="all, delete-orphan")
    releases = relationship("Release", back_populates="project", cascade="all, delete-orphan")

class Artifact(Base):
    __tablename__ = "artifacts"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(128), nullable=False, index=True)
    version = Column(String(64), nullable=False, index=True)
    file_name = Column(String(256), nullable=False)
    file_type = Column(String(64), nullable=False, index=True)  # jar, war, zip, tar, gz, binary, etc.
    file_size = Column(BigInteger, nullable=False)
    storage_path = Column(String(512), nullable=False)
    sha256 = Column(String(64), nullable=False, index=True)
    verification_status = Column(String(32), default="pending", nullable=False, index=True)  # verified, failed, error, pending
    release_stage = Column(String(32), default="development", nullable=False, index=True)  # development, staging, production
    is_archived = Column(Boolean, default=False, nullable=False, index=True)
    
    # Metadata
    build_id = Column(String(64), nullable=True, index=True)
    commit_sha = Column(String(64), nullable=True, index=True)
    branch = Column(String(128), nullable=True)
    ci_source = Column(String(64), default="manual", nullable=False)  # manual, github_actions, local_runner
    release_notes = Column(Text, default="", nullable=False)
    metadata_json = Column(Text, default="{}", nullable=False)
    
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="artifacts")
    verifications = relationship("VerificationRecord", back_populates="artifact", cascade="all, delete-orphan", order_by="desc(VerificationRecord.created_at)")
    provenance = relationship("Provenance", back_populates="artifact", uselist=False, cascade="all, delete-orphan")
    sboms = relationship("Sbom", back_populates="artifact", cascade="all, delete-orphan")
    scans = relationship("SecurityScan", back_populates="artifact", cascade="all, delete-orphan")
    releases = relationship("Release", back_populates="artifact", cascade="all, delete-orphan")

class Build(Base):
    __tablename__ = "builds"

    id = Column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    build_number = Column(Integer, nullable=False)
    pipeline_name = Column(String(128), default="build", nullable=False)
    ci_provider = Column(String(64), default="github_actions", nullable=False)
    commit_sha = Column(String(64), default="", nullable=False)
    branch = Column(String(128), default="main", nullable=False)
    tag = Column(String(64), default="", nullable=False)
    builder_identity = Column(String(128), default="runner", nullable=False)
    status = Column(String(32), default="success", nullable=False)  # success, failed, running
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    raw_metadata_json = Column(Text, default="{}", nullable=False)

    project = relationship("Project", back_populates="builds")
    provenances = relationship("Provenance", back_populates="build")

class Provenance(Base):
    __tablename__ = "provenances"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    build_id = Column(String(64), ForeignKey("builds.id", ondelete="SET NULL"), nullable=True)
    
    repository_url = Column(String(256), default="", nullable=False)
    repository_name = Column(String(128), default="", nullable=False)
    commit_sha = Column(String(64), default="", nullable=False)
    branch = Column(String(128), default="", nullable=False)
    tag = Column(String(64), default="", nullable=False)
    build_number = Column(String(32), default="", nullable=False)
    ci_workflow = Column(String(128), default="", nullable=False)
    ci_provider = Column(String(64), default="manual", nullable=False)
    builder_identity = Column(String(128), default="", nullable=False)
    build_timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    
    is_ci_verified = Column(Boolean, default=False, nullable=False)  # True if submitted with valid CI token
    verification_details_json = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    artifact = relationship("Artifact", back_populates="provenance")
    build = relationship("Build", back_populates="provenances")

class VerificationRecord(Base):
    __tablename__ = "verification_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    original_sha256 = Column(String(64), nullable=False)
    calculated_sha256 = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False)  # verified, failed, error
    verified_by = Column(String(128), default="system", nullable=False)
    candidate_filename = Column(String(256), nullable=True)  # Populated during tamper candidate verification
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    artifact = relationship("Artifact", back_populates="verifications")

class Sbom(Base):
    __tablename__ = "sboms"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    format = Column(String(32), default="cyclonedx", nullable=False)  # cyclonedx, spdx
    version = Column(String(32), default="1.5", nullable=False)
    component_count = Column(Integer, default=0, nullable=False)
    raw_content = Column(Text, default="", nullable=False)
    components_json = Column(Text, default="[]", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    artifact = relationship("Artifact", back_populates="sboms")

class SecurityScan(Base):
    __tablename__ = "security_scans"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    scanner_name = Column(String(64), default="trivy", nullable=False)
    status = Column(String(32), default="completed", nullable=False)  # completed, failed
    critical_count = Column(Integer, default=0, nullable=False)
    high_count = Column(Integer, default=0, nullable=False)
    medium_count = Column(Integer, default=0, nullable=False)
    low_count = Column(Integer, default=0, nullable=False)
    unknown_count = Column(Integer, default=0, nullable=False)
    raw_report_json = Column(Text, default="{}", nullable=False)
    scanned_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    artifact = relationship("Artifact", back_populates="scans")
    findings = relationship("SecurityFinding", back_populates="scan", cascade="all, delete-orphan")

class SecurityFinding(Base):
    __tablename__ = "security_findings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    scan_id = Column(String(36), ForeignKey("security_scans.id", ondelete="CASCADE"), nullable=False, index=True)
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    vulnerability_id = Column(String(64), nullable=False, index=True)  # CVE-2024-XXXX
    package_name = Column(String(128), nullable=False, index=True)
    installed_version = Column(String(64), default="", nullable=False)
    fixed_version = Column(String(64), default="", nullable=False)
    severity = Column(String(32), nullable=False, index=True)  # CRITICAL, HIGH, MEDIUM, LOW, UNKNOWN
    title = Column(String(256), default="", nullable=False)
    description = Column(Text, default="", nullable=False)
    cvss_score = Column(String(16), default="", nullable=False)
    primary_url = Column(String(512), default="", nullable=False)

    scan = relationship("SecurityScan", back_populates="findings")

class Release(Base):
    __tablename__ = "releases"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    version = Column(String(64), nullable=False, index=True)
    environment = Column(String(32), nullable=False, index=True)  # development, staging, production
    status = Column(String(32), default="active", nullable=False)  # active, superseded, rolled_back
    release_notes = Column(Text, default="", nullable=False)
    created_by = Column(String(128), default="system", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    project = relationship("Project", back_populates="releases")
    artifact = relationship("Artifact", back_populates="releases")
    promotions = relationship("ReleasePromotion", back_populates="release", cascade="all, delete-orphan")

class ReleasePromotion(Base):
    __tablename__ = "release_promotions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    release_id = Column(String(36), ForeignKey("releases.id", ondelete="CASCADE"), nullable=False, index=True)
    artifact_id = Column(String(36), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False, index=True)
    from_environment = Column(String(32), nullable=False)
    to_environment = Column(String(32), nullable=False)
    status = Column(String(32), default="approved", nullable=False)  # approved, blocked
    policy_evaluation_json = Column(Text, default="{}", nullable=False)
    promoted_by = Column(String(128), default="system", nullable=False)
    notes = Column(Text, default="", nullable=False)
    promoted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    release = relationship("Release", back_populates="promotions")

class ReleasePolicy(Base):
    __tablename__ = "release_policies"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(128), nullable=False)
    description = Column(Text, default="", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    
    require_integrity_verified = Column(Boolean, default=True, nullable=False)
    require_provenance = Column(Boolean, default=True, nullable=False)
    require_sbom = Column(Boolean, default=False, nullable=False)
    max_critical_vulns = Column(Integer, default=0, nullable=False)  # 0 means no critical allowed
    max_high_vulns = Column(Integer, default=2, nullable=False)
    require_registered_project = Column(Boolean, default=True, nullable=False)
    
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    actor = Column(String(128), default="system", nullable=False, index=True)
    action = Column(String(64), nullable=False, index=True)  # upload, download, delete, archive, verify, promote, etc.
    resource = Column(String(64), nullable=False, index=True)  # artifact, project, release, ci_token, etc.
    resource_id = Column(String(128), default="", nullable=False, index=True)
    status = Column(String(32), default="success", nullable=False)  # success, failure
    details_json = Column(Text, default="{}", nullable=False)
    ip_address = Column(String(64), default="", nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

class CiToken(Base):
    __tablename__ = "ci_tokens"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(128), nullable=False)
    token_hash = Column(String(256), nullable=False, index=True)
    token_prefix = Column(String(16), nullable=False)  # bv_ci_...
    is_active = Column(Boolean, default=True, nullable=False)
    last_used_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="ci_tokens")

class StoragePolicy(Base):
    __tablename__ = "storage_policies"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(128), nullable=False)
    max_age_days = Column(Integer, default=90, nullable=False)
    keep_minimum_versions = Column(Integer, default=3, nullable=False)
    auto_archive_after_days = Column(Integer, default=30, nullable=False)
    apply_to_unreleased_only = Column(Boolean, default=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
