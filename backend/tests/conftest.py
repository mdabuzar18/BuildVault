import pytest
import os
import shutil
from pathlib import Path
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Set test environment
os.environ["ENVIRONMENT"] = "testing"
os.environ["DATABASE_URL"] = "sqlite:///./test_buildvault.db"
test_storage = Path("./test_storage")
os.environ["STORAGE_DIR"] = str(test_storage / "artifacts")
os.environ["TEMP_DIR"] = str(test_storage / "temp")

from app.database import Base, get_db
from app.main import app
from app.seed import seed_database
from app.models import User
from app.utils.security import create_access_token

test_engine = create_engine(
    os.environ["DATABASE_URL"],
    connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    seed_database(force=True)
    yield
    # Cleanup
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_buildvault.db"):
        os.remove("./test_buildvault.db")
    if test_storage.exists():
        shutil.rmtree(test_storage, ignore_errors=True)

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

@pytest.fixture
def admin_token(client):
    res = client.post("/api/auth/login", json={"username": "admin", "password": "Admin123!"})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture
def dev_token(client):
    res = client.post("/api/auth/login", json={"username": "developer", "password": "Dev123!"})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture
def viewer_token(client):
    res = client.post("/api/auth/login", json={"username": "viewer", "password": "View123!"})
    assert res.status_code == 200
    return res.json()["access_token"]
