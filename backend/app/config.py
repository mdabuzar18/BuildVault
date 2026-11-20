import os
from pathlib import Path
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "BuildVault"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "buildvault-super-secret-production-key-change-in-prod-32bytes")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./buildvault.db")
    
    # Artifact Storage
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", str(Path(__file__).parent.parent / "storage" / "artifacts"))
    TEMP_DIR: str = os.getenv("TEMP_DIR", str(Path(__file__).parent.parent / "storage" / "temp"))
    MAX_UPLOAD_SIZE_MB: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "500"))
    
    # Security & Scanner paths
    SYFT_PATH: str = os.getenv("SYFT_PATH", "syft")
    TRIVY_PATH: str = os.getenv("TRIVY_PATH", "trivy")
    
    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "*"]

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()

# Ensure storage directories exist
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
os.makedirs(settings.TEMP_DIR, exist_ok=True)
