import os
import io
import tarfile
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.seed import seed_database
from app.database import SessionLocal
from app.models import Artifact, Release

client = TestClient(app)

def test_full_demo_lifecycle():
    """
    Validates the complete BuildVault developer & security lifecycle:
    1. Authenticate with admin credentials
    2. Query registered projects
    3. Ingest brand new artifact binary and verify streaming SHA-256 calculation
    4. Verify cryptographic integrity against on-disk file (PASS)
    5. Generate & inspect CycloneDX 1.5 SBOM
    6. Simulate physical 1-bit supply-chain mutation
    7. Re-verify integrity (DETECTS TAMPERING!)
    8. Attempt promotion through release policy gate (PROMOTION BLOCKED!)
    """
    # 1. Login
    login_resp = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "Admin123!"}
    )
    assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Get Project
    proj_resp = client.get("/api/projects", headers=headers)
    assert proj_resp.status_code == 200
    projects = proj_resp.json()
    assert len(projects) > 0
    project_id = projects[0]["id"]

    # 3. Create and upload an archive artifact
    tar_buf = io.BytesIO()
    with tarfile.open(fileobj=tar_buf, mode="w:gz") as tar:
        payload = b"print('BuildVault Payment Gateway Microservice v2.1.0')\n"
        ti = tarfile.TarInfo(name="app/main.py")
        ti.size = len(payload)
        tar.addfile(ti, io.BytesIO(payload))
    tar_bytes = tar_buf.getvalue()

    upload_resp = client.post(
        "/api/artifacts",
        data={
            "project_id": project_id,
            "name": "payment-gateway",
            "version": "2.1.0",
            "commit_sha": "a7f3c9e21",
            "branch": "release/2.1.0"
        },
        files={"file": ("payment-gateway-2.1.0.tar.gz", tar_bytes, "application/gzip")},
        headers=headers
    )
    assert upload_resp.status_code in (200, 201), upload_resp.text
    art = upload_resp.json()
    art_id = art["id"]
    orig_sha = art["sha256"]
    assert len(orig_sha) == 64

    # 4. Verify cryptographic integrity (Stored file vs registered hash)
    ver_resp = client.post(f"/api/integrity/artifacts/{art_id}/verify", headers=headers)
    assert ver_resp.status_code == 200
    ver_data = ver_resp.json()
    assert ver_data["status"] == "verified"
    assert ver_data["original_sha256"] == ver_data["calculated_sha256"]

    # 5. Generate and check CycloneDX SBOM
    sbom_resp = client.post(f"/api/sbom/artifacts/{art_id}/generate", headers=headers)
    assert sbom_resp.status_code == 200
    sbom_data = sbom_resp.json()
    assert sbom_data["format"] == "cyclonedx"
    assert "components" in sbom_data

    # 6. Simulate supply-chain attack (1-bit mutation candidate)
    tamper_resp = client.post(f"/api/integrity/artifacts/{art_id}/simulate-tamper", headers=headers)
    assert tamper_resp.status_code == 200
    tamper_data = tamper_resp.json()
    assert tamper_data["status"] == "failed"
    assert tamper_data["original_sha256"] != tamper_data["calculated_sha256"]

    # 7. Upload candidate tampered binary to verify-candidate endpoint
    tampered_bytes = bytearray(tar_bytes)
    tampered_bytes[len(tampered_bytes) // 2] ^= 0x01
    cand_resp = client.post(
        f"/api/integrity/artifacts/{art_id}/verify-candidate",
        files={"file": ("tampered-candidate.tar.gz", bytes(tampered_bytes), "application/gzip")},
        headers=headers
    )
    assert cand_resp.status_code == 200
    cand_data = cand_resp.json()
    assert cand_data["status"] == "failed"
    assert cand_data["match"] is False

    # 8. Attempt promotion through release policy gate
    # When an artifact has failed verification, policy gate blocks promotion
    db = SessionLocal()
    art_obj = db.query(Artifact).filter(Artifact.id == art_id).first()
    art_obj.verification_status = "failed"
    db.commit()
    db.close()

    promo_resp = client.post(
        f"/api/releases/artifacts/{art_id}/promote",
        json={"target_environment": "production"},
        headers=headers
    )
    assert promo_resp.status_code == 400
    detail_str = str(promo_resp.json()["detail"]).lower()
    assert "integrity verification" in detail_str
