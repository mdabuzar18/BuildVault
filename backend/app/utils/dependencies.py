from fastapi import Depends, HTTPException, status, Header, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, CiToken
from app.utils.security import decode_access_token, hash_ci_token
from datetime import datetime, timezone

security_bearer = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_bearer),
    db: Session = Depends(get_db)
) -> User:
    """Validate JWT token and return the authenticated User."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token payload invalid"
        )

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive"
        )

    return user

def require_role(roles: list[str]):
    """Enforce role-based access control (RBAC)."""
    def role_checker(current_user: User = Depends(get_current_user)):
        if current_user.role not in roles and current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Requires one of {roles} role"
            )
        return current_user
    return role_checker

def get_client_ip(request: Request) -> str:
    """Extract client IP address for audit logs."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"

def verify_ci_token(
    x_ci_token: str | None = Header(None, alias="X-CI-Token"),
    credentials: HTTPAuthorizationCredentials = Depends(security_bearer),
    db: Session = Depends(get_db)
) -> CiToken:
    """
    Validate a project-scoped CI Token.
    Accepts token in X-CI-Token header or Authorization: Bearer bv_ci_...
    """
    raw_token = x_ci_token
    if not raw_token and credentials and credentials.credentials.startswith("bv_ci_"):
        raw_token = credentials.credentials

    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing CI credentials. Provide X-CI-Token header or Bearer bv_ci_... token."
        )

    token_hash = hash_ci_token(raw_token)
    ci_token = db.query(CiToken).filter(
        CiToken.token_hash == token_hash,
        CiToken.is_active == True
    ).first()

    if not ci_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked CI token."
        )

    if ci_token.expires_at and ci_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="CI token has expired."
        )

    # Update last used timestamp
    ci_token.last_used_at = datetime.now(timezone.utc)
    db.commit()

    return ci_token
