import json
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models import Artifact, Release, ReleasePromotion, ReleasePolicy, SecurityScan, Sbom, Provenance
from app.services.audit_service import audit_service

class ReleasePolicyEngine:
    @staticmethod
    def evaluate_artifact_for_release(db: Session, artifact_id: str, target_environment: str) -> dict:
        """
        Evaluate an artifact against active release policies to determine promotion eligibility.
        """
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        # Get active release policy or use safe default
        policy = db.query(ReleasePolicy).filter(ReleasePolicy.is_active == True).first()
        if not policy:
            policy = ReleasePolicy(
                name="Default Enterprise Policy",
                description="Default security, provenance and integrity verification gate",
                require_integrity_verified=True,
                require_provenance=True,
                require_sbom=False,
                max_critical_vulns=0,
                max_high_vulns=2,
                require_registered_project=True
            )
            db.add(policy)
            db.commit()
            db.refresh(policy)

        checks = []
        eligible = True
        reasons = []

        # Check 1: Integrity Verification
        is_verified = (artifact.verification_status == "verified")
        checks.append({
            "name": "Integrity Verification",
            "required": policy.require_integrity_verified,
            "passed": is_verified if policy.require_integrity_verified else True,
            "details": f"Status: {artifact.verification_status}. SHA-256 fingerprint verified against binary."
        })
        if policy.require_integrity_verified and not is_verified:
            eligible = False
            reasons.append("Artifact has not passed SHA-256 integrity verification")

        # Check 2: Build Provenance
        has_provenance = (artifact.provenance is not None)
        checks.append({
            "name": "Build Provenance Recorded",
            "required": policy.require_provenance,
            "passed": has_provenance if policy.require_provenance else True,
            "details": f"Recorded commit: {artifact.provenance.commit_sha[:8] if has_provenance and artifact.provenance.commit_sha else 'None'}"
        })
        if policy.require_provenance and not has_provenance:
            eligible = False
            reasons.append("Artifact is missing build provenance metadata")

        # Check 3: SBOM Available
        sbom_count = db.query(Sbom).filter(Sbom.artifact_id == artifact.id).count()
        has_sbom = sbom_count > 0
        checks.append({
            "name": "Software Bill of Materials (SBOM)",
            "required": policy.require_sbom,
            "passed": has_sbom if policy.require_sbom else True,
            "details": f"SBOM Status: {'Generated' if has_sbom else 'Not Generated'}"
        })
        if policy.require_sbom and not has_sbom:
            eligible = False
            reasons.append("Artifact is missing an associated SBOM")

        # Check 4: Security Vulnerabilities
        latest_scan = db.query(SecurityScan).filter(SecurityScan.artifact_id == artifact.id).order_by(SecurityScan.scanned_at.desc()).first()
        crit_vulns = latest_scan.critical_count if latest_scan else 0
        high_vulns = latest_scan.high_count if latest_scan else 0

        sec_passed = (crit_vulns <= policy.max_critical_vulns) and (high_vulns <= policy.max_high_vulns)
        checks.append({
            "name": "Vulnerability Threshold Gate",
            "required": True,
            "passed": sec_passed,
            "details": f"Critical: {crit_vulns} (Max: {policy.max_critical_vulns}), High: {high_vulns} (Max: {policy.max_high_vulns})"
        })
        if not sec_passed:
            eligible = False
            reasons.append(f"Security vulnerabilities exceed policy thresholds (Critical: {crit_vulns}, High: {high_vulns})")

        # Check 5: Project Association
        has_project = (artifact.project_id is not None and artifact.project is not None)
        checks.append({
            "name": "Registered Project Association",
            "required": policy.require_registered_project,
            "passed": has_project,
            "details": f"Project: {artifact.project.name if has_project else 'None'}"
        })
        if policy.require_registered_project and not has_project:
            eligible = False
            reasons.append("Artifact must be associated with an active registered project")

        return {
            "eligible": eligible,
            "artifact_id": artifact.id,
            "artifact_name": artifact.name,
            "version": artifact.version,
            "current_stage": artifact.release_stage,
            "target_environment": target_environment,
            "policy_name": policy.name,
            "checks": checks,
            "reasons": reasons
        }

    @staticmethod
    def promote_artifact(
        db: Session,
        artifact_id: str,
        target_environment: str,
        notes: str = "",
        actor: str = "system",
        force: bool = False
    ) -> ReleasePromotion:
        """
        Promote an artifact to the target environment if policy requirements pass.
        Promotes the exact same binary without rebuilding.
        """
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        eval_result = ReleasePolicyEngine.evaluate_artifact_for_release(db, artifact_id, target_environment)
        if not eval_result["eligible"] and not force:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "message": "Promotion blocked by Release Policy",
                    "reasons": eval_result["reasons"],
                    "checks": eval_result["checks"]
                }
            )

        from_env = artifact.release_stage

        # Create or update active release for this project and environment
        existing_release = db.query(Release).filter(
            Release.project_id == artifact.project_id,
            Release.environment == target_environment,
            Release.status == "active"
        ).first()

        if existing_release and existing_release.artifact_id != artifact.id:
            existing_release.status = "superseded"
            db.add(existing_release)

        release = Release(
            project_id=artifact.project_id,
            artifact_id=artifact.id,
            version=artifact.version,
            environment=target_environment,
            status="active",
            release_notes=notes or f"Promoted {artifact.name} v{artifact.version} to {target_environment}",
            created_by=actor
        )
        db.add(release)
        db.flush()

        promotion = ReleasePromotion(
            release_id=release.id,
            artifact_id=artifact.id,
            from_environment=from_env,
            to_environment=target_environment,
            status="approved",
            policy_evaluation_json=json.dumps(eval_result),
            promoted_by=actor,
            notes=notes
        )
        db.add(promotion)

        # Update artifact current stage to the highest stage
        artifact.release_stage = target_environment
        db.add(artifact)

        db.commit()
        db.refresh(promotion)

        audit_service.log(
            db=db,
            action="promote_release",
            resource="release",
            resource_id=release.id,
            actor=actor,
            details={
                "artifact_id": artifact.id,
                "artifact_name": artifact.name,
                "version": artifact.version,
                "from_environment": from_env,
                "to_environment": target_environment,
                "notes": notes
            }
        )

        return promotion

release_policy_engine = ReleasePolicyEngine()
