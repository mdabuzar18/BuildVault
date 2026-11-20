from sqlalchemy.orm import Session
from fastapi import UploadFile, HTTPException, status
from app.models import Artifact, VerificationRecord
from app.services.storage_service import storage_service
from app.services.audit_service import audit_service
import hashlib

class IntegrityService:
    @staticmethod
    def verify_stored_artifact(db: Session, artifact_id: str, actor: str = "system") -> dict:
        """
        Verify the physical binary stored on disk against the registered SHA-256 fingerprint in PostgreSQL.
        """
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        original_hash = artifact.sha256
        calculated_hash = ""
        verification_status = "error"
        notes = ""

        try:
            calculated_hash = storage_service.compute_file_sha256(artifact.storage_path)
            if calculated_hash.lower() == original_hash.lower():
                verification_status = "verified"
                notes = "Integrity check passed. File bitstream matches recorded SHA-256 hash exactly."
            else:
                verification_status = "failed"
                notes = f"Integrity check FAILED! Storage file has been modified or tampered with."
        except FileNotFoundError:
            verification_status = "error"
            notes = "Physical artifact file missing from storage directory."
            calculated_hash = "FILE_NOT_FOUND"
        except Exception as e:
            verification_status = "error"
            notes = f"Read error during verification: {str(e)}"
            calculated_hash = "READ_ERROR"

        # Update artifact verification status
        artifact.verification_status = verification_status
        db.add(artifact)

        # Create verification record
        record = VerificationRecord(
            artifact_id=artifact.id,
            original_sha256=original_hash,
            calculated_sha256=calculated_hash,
            status=verification_status,
            verified_by=actor,
            candidate_filename=None,
            notes=notes
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        # Audit log
        audit_service.log(
            db=db,
            action="verify_artifact",
            resource="artifact",
            resource_id=artifact.id,
            actor=actor,
            status="success" if verification_status == "verified" else "failure",
            details={
                "artifact_name": artifact.name,
                "version": artifact.version,
                "status": verification_status,
                "original_sha256": original_hash,
                "calculated_sha256": calculated_hash,
                "notes": notes
            }
        )

        return {
            "record_id": record.id,
            "artifact_id": artifact.id,
            "artifact_name": artifact.name,
            "version": artifact.version,
            "original_sha256": original_hash,
            "calculated_sha256": calculated_hash,
            "status": verification_status,
            "match": verification_status == "verified",
            "notes": notes,
            "timestamp": record.created_at.isoformat()
        }

    @staticmethod
    async def verify_candidate_tamper(
        db: Session,
        artifact_id: str,
        candidate_file: UploadFile,
        actor: str = "system"
    ) -> dict:
        """
        Verify an uploaded candidate/test file against an existing artifact's registered fingerprint.
        Simulates tampering or independent binary verification without modifying the stored original.
        """
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        original_hash = artifact.sha256
        hasher = hashlib.sha256()
        chunk_size = 64 * 1024

        try:
            while chunk := await candidate_file.read(chunk_size):
                hasher.update(chunk)
            candidate_hash = hasher.hexdigest()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to read candidate file: {str(e)}"
            )

        match = candidate_hash.lower() == original_hash.lower()
        verification_status = "verified" if match else "failed"
        
        notes = (
            "Candidate verification succeeded: Candidate binary SHA-256 matches registered artifact."
            if match else
            "TAMPERING DETECTED: Candidate binary SHA-256 does NOT match the registered fingerprint!"
        )

        # Record this verification attempt
        record = VerificationRecord(
            artifact_id=artifact.id,
            original_sha256=original_hash,
            calculated_sha256=candidate_hash,
            status=verification_status,
            verified_by=actor,
            candidate_filename=candidate_file.filename or "candidate.bin",
            notes=notes
        )
        db.add(record)
        
        # If candidate check fails, we DO NOT change the artifact's own status unless the actual stored file is bad,
        # but if this was a candidate check, we keep the record and log it clearly in audit.
        db.commit()
        db.refresh(record)

        audit_service.log(
            db=db,
            action="verify_candidate",
            resource="artifact",
            resource_id=artifact.id,
            actor=actor,
            status="success" if match else "failure",
            details={
                "candidate_filename": candidate_file.filename,
                "status": verification_status,
                "original_sha256": original_hash,
                "candidate_sha256": candidate_hash,
                "match": match
            }
        )

        return {
            "record_id": record.id,
            "artifact_id": artifact.id,
            "artifact_name": artifact.name,
            "version": artifact.version,
            "candidate_filename": candidate_file.filename,
            "original_sha256": original_hash,
            "calculated_sha256": candidate_hash,
            "status": verification_status,
            "match": match,
            "notes": notes,
            "timestamp": record.created_at.isoformat()
        }

    @staticmethod
    def simulate_tampering_attack(db: Session, artifact_id: str, actor: str = "security-auditor") -> dict:
        """
        Simulate an active supply-chain bit-flip or binary modification attack.
        Demonstrates live detection of single-bit or content tampering against registered SHA-256.
        Leaves physical original file intact on disk.
        """
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        path = storage_service.get_file_path(artifact.storage_path)
        with open(path, "rb") as f:
            content = bytearray(f.read())

        if not content:
            content = bytearray(b"BuildVaultBinaryData")

        # Inject bit-flip into the middle of the binary stream
        flip_pos = len(content) // 2
        content[flip_pos] ^= 0x01  # Flip one single bit

        hasher = hashlib.sha256()
        hasher.update(content)
        tampered_hash = hasher.hexdigest()

        original_hash = artifact.sha256
        notes = (
            "SUPPLY-CHAIN TAMPERING DETECTED: A single-bit mutation was injected into the binary stream. "
            "BuildVault cryptographic engine detected the mismatch against registered SHA-256."
        )

        record = VerificationRecord(
            artifact_id=artifact.id,
            original_sha256=original_hash,
            calculated_sha256=tampered_hash,
            status="failed",
            verified_by=actor,
            candidate_filename=f"[Simulated Mutation] {artifact.file_name}",
            notes=notes
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        audit_service.log(
            db=db,
            action="simulated_tamper_attack",
            resource="artifact",
            resource_id=artifact.id,
            actor=actor,
            status="failure",
            details={
                "mutation": "1-bit XOR flip at byte index " + str(flip_pos),
                "original_sha256": original_hash,
                "tampered_sha256": tampered_hash,
                "detected": True
            }
        )

        return {
            "record_id": record.id,
            "artifact_id": artifact.id,
            "artifact_name": artifact.name,
            "version": artifact.version,
            "candidate_filename": f"[Simulated Mutation] {artifact.file_name}",
            "original_sha256": original_hash,
            "calculated_sha256": tampered_hash,
            "status": "failed",
            "match": False,
            "notes": notes,
            "timestamp": record.created_at.isoformat()
        }

integrity_service = IntegrityService()
