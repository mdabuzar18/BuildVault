from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, User
from app.schemas import AuditLogResponse
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/audit", tags=["Audit Logs"])

@router.get("", response_model=list[AuditLogResponse])
def list_audit_logs(
    actor: str | None = None,
    action: str | None = None,
    resource: str | None = None,
    resource_id: str | None = None,
    status_str: str | None = Query(None, alias="status"),
    search: str | None = None,
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(AuditLog)

    if actor:
        query = query.filter(AuditLog.actor.ilike(f"%{actor.strip()}%"))
    if action:
        query = query.filter(AuditLog.action == action)
    if resource:
        query = query.filter(AuditLog.resource == resource)
    if resource_id:
        query = query.filter(AuditLog.resource_id == resource_id)
    if status_str:
        query = query.filter(AuditLog.status == status_str)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            (AuditLog.action.ilike(s)) |
            (AuditLog.actor.ilike(s)) |
            (AuditLog.resource.ilike(s)) |
            (AuditLog.resource_id.ilike(s)) |
            (AuditLog.details_json.ilike(s))
        )

    logs = query.order_by(AuditLog.timestamp.desc()).offset(offset).limit(limit).all()
    return [AuditLogResponse.model_validate(l) for l in logs]
