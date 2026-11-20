import json
from sqlalchemy.orm import Session
from app.models import AuditLog

class AuditService:
    @staticmethod
    def log(
        db: Session,
        action: str,
        resource: str,
        resource_id: str,
        actor: str = "system",
        status: str = "success",
        details: dict | None = None,
        ip_address: str = ""
    ) -> AuditLog:
        """Create an immutable audit log entry."""
        details_str = json.dumps(details or {})
        entry = AuditLog(
            actor=actor,
            action=action,
            resource=resource,
            resource_id=resource_id,
            status=status,
            details_json=details_str,
            ip_address=ip_address
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return entry

audit_service = AuditService()
