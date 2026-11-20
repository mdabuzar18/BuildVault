import os
import zipfile
import tarfile
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta
from app.database import SessionLocal, Base, engine
from app.models import (
    User, Project, Artifact, Build, Provenance, VerificationRecord,
    Sbom, SecurityScan, SecurityFinding, Release, ReleasePromotion,
    ReleasePolicy, AuditLog, CiToken, StoragePolicy
)
from app.utils.security import hash_password, generate_ci_token
from app.config import settings
from app.services.storage_service import storage_service

def seed_database(force: bool = False):
    print("Initializing BuildVault Database...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if users already seeded
        existing_admin = db.query(User).filter(User.username == "admin").first()
        if existing_admin and not force:
            print("Database already contains users. Skipping initial seed (use force=True to reseed).")
            return

        if force and existing_admin:
            print("Force reseed: purging existing database records...")
            for model in [
                AuditLog, ReleasePromotion, Release, SecurityFinding, SecurityScan,
                Sbom, VerificationRecord, Provenance, Build, Artifact, CiToken,
                ReleasePolicy, StoragePolicy, Project, User
            ]:
                try:
                    db.query(model).delete()
                except Exception:
                    pass
            db.commit()

        print("Seeding default roles and users...")
        users = [
            User(
                username="admin",
                email="admin@buildvault.local",
                hashed_password=hash_password("Admin123!"),
                role="admin"
            ),
            User(
                username="developer",
                email="developer@buildvault.local",
                hashed_password=hash_password("Dev123!"),
                role="developer"
            ),
            User(
                username="viewer",
                email="viewer@buildvault.local",
                hashed_password=hash_password("View123!"),
                role="viewer"
            )
        ]
        db.add_all(users)
        db.commit()

        # Seed Policies
        print("Seeding release and storage policies...")
        policy = ReleasePolicy(
            name="Strict Production Security Gate",
            description="Enforces SHA-256 integrity verification, provenance, and zero critical vulnerabilities",
            is_active=True,
            require_integrity_verified=True,
            require_provenance=True,
            require_sbom=False,
            max_critical_vulns=0,
            max_high_vulns=2,
            require_registered_project=True
        )
        storage_pol = StoragePolicy(
            name="Standard 90-Day Retention",
            max_age_days=90,
            keep_minimum_versions=3,
            auto_archive_after_days=30,
            apply_to_unreleased_only=True,
            is_active=True
        )
        db.add(policy)
        db.add(storage_pol)
        db.commit()

        # Seed Projects
        print("Seeding enterprise projects...")
        p_gateway = Project(
            name="Vault Gateway",
            slug="vault-gateway",
            description="High-performance edge reverse proxy and authentication gateway service.",
            repository_url="https://github.com/buildvault/vault-gateway",
            repository_provider="github",
            default_branch="main"
        )
        p_auth = Project(
            name="Auth Service",
            slug="auth-service",
            description="OAuth2 and OpenID Connect identity provider with RBAC.",
            repository_url="https://github.com/buildvault/auth-service",
            repository_provider="github",
            default_branch="main"
        )
        p_pipeline = Project(
            name="Data Pipeline",
            slug="data-pipeline",
            description="Real-time event stream ingest and data warehouse ETL jobs.",
            repository_url="https://github.com/buildvault/data-pipeline",
            repository_provider="github",
            default_branch="master"
        )
        db.add_all([p_gateway, p_auth, p_pipeline])
        db.commit()

        # Seed CI Scoped Tokens for Projects
        print("Seeding project CI scoped tokens...")
        _, pfx1, hash1 = generate_ci_token()
        _, pfx2, hash2 = generate_ci_token()
        tok1 = CiToken(project_id=p_gateway.id, name="github-actions-main", token_prefix=pfx1, token_hash=hash1)
        tok2 = CiToken(project_id=p_auth.id, name="runner-local-auth", token_prefix=pfx2, token_hash=hash2)
        db.add_all([tok1, tok2])
        db.commit()

        # Create real sample binary artifact files on filesystem
        print("Creating physical sample artifacts on disk...")
        storage_dir = Path(settings.STORAGE_DIR)
        storage_dir.mkdir(parents=True, exist_ok=True)

        # Artifact 1: gateway-service-v2.4.0.jar
        art1_file = storage_dir / "artifact_gateway_v2.4.0.jar"
        with zipfile.ZipFile(art1_file, "w") as z:
            z.writestr("META-INF/MANIFEST.MF", "Manifest-Version: 1.0\nMain-Class: org.buildvault.gateway.Main\n")
            z.writestr("META-INF/maven/org.buildvault/vault-gateway/pom.properties", "version=2.4.0\ngroupId=org.buildvault\nartifactId=vault-gateway\n")
            z.writestr("application.yml", "server:\n  port: 8080\n")
            z.writestr("classes/org/buildvault/Gateway.class", b"\xca\xfe\xba\xbe\x00\x00\x00\x34BuildVaultGatewayBinaryStream")
        
        art1_sha = storage_service.compute_file_sha256(str(art1_file))
        art1_size = art1_file.stat().st_size

        now_time = datetime.now(timezone.utc)

        artifact1 = Artifact(
            project_id=p_gateway.id,
            name="vault-gateway",
            version="2.4.0",
            file_name="vault-gateway-2.4.0.jar",
            file_type="jar",
            file_size=art1_size,
            storage_path=str(art1_file),
            sha256=art1_sha,
            verification_status="verified",
            release_stage="production",
            is_archived=False,
            build_id="build-gw-104",
            commit_sha="a7b4f91c3e028d7b1a92e476c52a91f4b82d3e1a",
            branch="main",
            ci_source="github_actions",
            created_at=now_time - timedelta(days=4),
            release_notes="Production release with optimized HTTP/2 proxy streaming and zero latency routing."
        )
        db.add(artifact1)
        db.flush()

        # Build & Provenance for Artifact 1
        build1 = Build(
            id="build-gw-104",
            project_id=p_gateway.id,
            build_number=104,
            pipeline_name="production-release-workflow",
            ci_provider="github_actions",
            commit_sha="a7b4f91c3e028d7b1a92e476c52a91f4b82d3e1a",
            branch="main",
            tag="v2.4.0",
            builder_identity="github-runner-macos-arm64",
            status="success"
        )
        db.add(build1)

        prov1 = Provenance(
            artifact_id=artifact1.id,
            build_id=build1.id,
            repository_url=p_gateway.repository_url,
            repository_name=p_gateway.name,
            commit_sha=build1.commit_sha,
            branch="main",
            tag="v2.4.0",
            build_number="104",
            ci_workflow="release.yml",
            ci_provider="github_actions",
            builder_identity=build1.builder_identity,
            is_ci_verified=True,
            verification_details_json=json.dumps({"runner_os": "macOS", "arch": "arm64", "signed": True})
        )
        db.add(prov1)

        # Verification record for Artifact 1
        v1 = VerificationRecord(
            artifact_id=artifact1.id,
            original_sha256=art1_sha,
            calculated_sha256=art1_sha,
            status="verified",
            verified_by="system-validator",
            notes="Physical disk bitstream matches recorded SHA-256 fingerprint exactly."
        )
        db.add(v1)

        # Release for Artifact 1
        rel1 = Release(
            project_id=p_gateway.id,
            artifact_id=artifact1.id,
            version=artifact1.version,
            environment="production",
            status="active",
            release_notes="Promoted to Production after passing all security and integrity policies.",
            created_by="admin"
        )
        db.add(rel1)

        # Artifact 2: auth-service-v1.8.2.tar.gz (Staging)
        art2_file = storage_dir / "artifact_auth_v1.8.2.tar.gz"
        with tarfile.open(art2_file, "w:gz") as tar:
            data = b'{"name": "auth-service", "version": "1.8.2", "license": "MIT"}'
            import io
            ti = tarfile.TarInfo(name="package.json")
            ti.size = len(data)
            tar.addfile(ti, io.BytesIO(data))

        art2_sha = storage_service.compute_file_sha256(str(art2_file))
        art2_size = art2_file.stat().st_size

        artifact2 = Artifact(
            project_id=p_auth.id,
            name="auth-service",
            version="1.8.2",
            file_name="auth-service-1.8.2.tar.gz",
            file_type="tar.gz",
            file_size=art2_size,
            storage_path=str(art2_file),
            sha256=art2_sha,
            verification_status="verified",
            release_stage="staging",
            is_archived=False,
            build_id="build-auth-42",
            commit_sha="c9d8e7f6a5b43210fe98dcba76543210fedcba98",
            branch="staging",
            ci_source="local_runner",
            created_at=now_time - timedelta(days=2),
            release_notes="Staging release candidate with WebAuthn and passkey support."
        )
        db.add(artifact2)
        db.flush()

        v2 = VerificationRecord(
            artifact_id=artifact2.id,
            original_sha256=art2_sha,
            calculated_sha256=art2_sha,
            status="verified",
            verified_by="developer",
            notes="Integrity verified successfully on staging candidate."
        )
        db.add(v2)

        # Artifact 3: data-pipeline-v0.9.1.zip (Development - with simulated tampering demonstration candidate)
        art3_file = storage_dir / "artifact_pipeline_v0.9.1.zip"
        with zipfile.ZipFile(art3_file, "w") as z:
            z.writestr("pipeline.py", "print('BuildVault Pipeline Engine')\n")
            z.writestr("requirements.txt", "pydantic>=2.0\nrequests>=2.28.0\n")

        art3_sha = storage_service.compute_file_sha256(str(art3_file))
        art3_size = art3_file.stat().st_size

        artifact3 = Artifact(
            project_id=p_pipeline.id,
            name="data-pipeline",
            version="0.9.1",
            file_name="data-pipeline-0.9.1.zip",
            file_type="zip",
            file_size=art3_size,
            storage_path=str(art3_file),
            sha256=art3_sha,
            verification_status="verified",
            release_stage="development",
            is_archived=False,
            build_id="build-pipe-12",
            commit_sha="55a4b3c2d1e0f98a7b6c5d4e3f2a1b0c9d8e7f6a",
            branch="master",
            ci_source="manual",
            created_at=now_time,
            release_notes="Nightly developer build of telemetry pipeline."
        )
        db.add(artifact3)
        db.flush()

        # Generate sample SBOM for Artifact 1
        sbom_components = [
            {"name": "vault-gateway", "version": "2.4.0", "type": "application", "licenses": ["Apache-2.0"], "purl": "pkg:maven/org.buildvault/vault-gateway@2.4.0"},
            {"name": "netty-codec-http2", "version": "4.1.100.Final", "type": "library", "licenses": ["Apache-2.0"], "purl": "pkg:maven/io.netty/netty-codec-http2@4.1.100.Final"},
            {"name": "jackson-databind", "version": "2.16.1", "type": "library", "licenses": ["Apache-2.0"], "purl": "pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.16.1"},
            {"name": "slf4j-api", "version": "2.0.9", "type": "library", "licenses": ["MIT"], "purl": "pkg:maven/org.slf4j/slf4j-api@2.0.9"},
            {"name": "micrometer-core", "version": "1.12.0", "type": "library", "licenses": ["Apache-2.0"], "purl": "pkg:maven/io.micrometer/micrometer-core@1.12.0"}
        ]
        sbom1 = Sbom(
            artifact_id=artifact1.id,
            format="cyclonedx",
            version="1.5",
            component_count=len(sbom_components),
            raw_content=json.dumps({"bomFormat": "CycloneDX", "specVersion": "1.5", "components": sbom_components}, indent=2),
            components_json=json.dumps(sbom_components)
        )
        db.add(sbom1)

        # Generate sample Security Scan for Artifact 1 (0 Critical, 1 Medium)
        sec_scan1 = SecurityScan(
            artifact_id=artifact1.id,
            scanner_name="trivy",
            status="completed",
            critical_count=0,
            high_count=0,
            medium_count=1,
            low_count=0,
            unknown_count=0,
            raw_report_json=json.dumps({"scanner": "trivy", "vulnerabilities": 1})
        )
        db.add(sec_scan1)
        db.flush()

        finding1 = SecurityFinding(
            scan_id=sec_scan1.id,
            artifact_id=artifact1.id,
            vulnerability_id="CVE-2023-35116",
            package_name="jackson-databind",
            installed_version="2.16.1",
            fixed_version="2.16.2",
            severity="MEDIUM",
            title="Jackson-databind Denial of Service vulnerability in cyclic data types",
            description="FasterXML jackson-databind allows remote attackers to cause a denial of service via deep recursion in deserialization.",
            cvss_score="6.5",
            primary_url="https://nvd.nist.gov/vuln/detail/CVE-2023-35116"
        )
        db.add(finding1)

        # Audit logs
        db.add(AuditLog(
            actor="admin",
            action="system_seed",
            resource="system",
            resource_id="init",
            status="success",
            details_json=json.dumps({"message": "Platform seed completed successfully"}),
            ip_address="127.0.0.1"
        ))

        db.commit()
        print("Demo seed completed successfully! 3 projects, 3 real artifacts, policies, users, SBOMs and scans initialized.")
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database(force=True)
