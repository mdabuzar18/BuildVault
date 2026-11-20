import os
import shutil
import hashlib
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException, status
from app.config import settings

class StorageService:
    def __init__(self, storage_dir: str = settings.STORAGE_DIR):
        self.storage_dir = Path(storage_dir).resolve()
        self.storage_dir.mkdir(parents=True, exist_ok=True)

    def _sanitize_filename(self, filename: str) -> str:
        # Strip path traversal attempts
        clean = Path(filename).name
        # Keep only basic alphanumeric and safe punctuation
        clean = "".join(c for c in clean if c.isalnum() or c in "._-")
        return clean or "artifact.bin"

    async def save_stream(self, upload_file: UploadFile, custom_uuid: str | None = None) -> tuple[str, str, int]:
        """
        Stream an incoming file directly to disk while computing SHA-256 in chunks.
        Returns: (storage_path, sha256_hash, file_size_bytes)
        """
        artifact_uuid = custom_uuid or str(uuid.uuid4())
        safe_name = self._sanitize_filename(upload_file.filename or "artifact.bin")
        target_filename = f"{artifact_uuid}_{safe_name}"
        destination = (self.storage_dir / target_filename).resolve()

        # Enforce path traversal protection
        if not str(destination).startswith(str(self.storage_dir)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid filename: potential path traversal detected"
            )

        hasher = hashlib.sha256()
        total_size = 0
        chunk_size = 64 * 1024  # 64 KB chunk
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

        try:
            with open(destination, "wb") as f_out:
                while True:
                    chunk = await upload_file.read(chunk_size)
                    if not chunk:
                        break
                    total_size += len(chunk)
                    if total_size > max_bytes:
                        raise HTTPException(
                            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            detail=f"Uploaded artifact exceeds maximum size limit of {settings.MAX_UPLOAD_SIZE_MB}MB"
                        )
                    hasher.update(chunk)
                    f_out.write(chunk)
        except Exception as e:
            if destination.exists():
                destination.unlink(missing_ok=True)
            if isinstance(e, HTTPException):
                raise e
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to save artifact stream: {str(e)}"
            )

        return str(destination), hasher.hexdigest(), total_size

    def compute_file_sha256(self, file_path: str) -> str:
        """Stream an existing file from disk and compute its SHA-256."""
        path = Path(file_path).resolve()
        if not path.is_file():
            raise FileNotFoundError(f"Artifact binary not found on disk at {file_path}")

        hasher = hashlib.sha256()
        chunk_size = 64 * 1024
        with open(path, "rb") as f:
            while chunk := f.read(chunk_size):
                hasher.update(chunk)
        return hasher.hexdigest()

    def get_file_path(self, storage_path: str) -> Path:
        """Verify and return the resolved safe file path."""
        path = Path(storage_path).resolve()
        if not str(path).startswith(str(self.storage_dir)) or not path.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Artifact binary file not found on storage"
            )
        return path

    def delete_file(self, storage_path: str) -> bool:
        """Delete an artifact file from storage."""
        try:
            path = Path(storage_path).resolve()
            if path.is_file() and str(path).startswith(str(self.storage_dir)):
                path.unlink(missing_ok=True)
                return True
        except Exception:
            pass
        return False

    def get_disk_stats(self) -> dict:
        """Return total disk capacity, free space, and BuildVault used bytes."""
        total, used, free = shutil.disk_usage(self.storage_dir)
        app_used = sum(f.stat().st_size for f in self.storage_dir.glob("*") if f.is_file())
        return {
            "total_disk_bytes": total,
            "free_disk_bytes": free,
            "buildvault_storage_bytes": app_used,
            "artifact_files_count": len([f for f in self.storage_dir.glob("*") if f.is_file()])
        }

storage_service = StorageService()
