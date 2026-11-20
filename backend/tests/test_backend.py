import io
import hashlib
from fastapi.testclient import TestClient

def test_auth_and_roles(client: TestClient, admin_token: str, dev_token: str, viewer_token: str):
    # Test invalid login
    res = client.post("/api/auth/login", json={"username": "admin", "password": "WrongPassword!"})
    assert res.status_code == 401

    # Test me endpoint
    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    assert res.json()["username"] == "admin"
    assert res.json()["role"] == "admin"

    # Viewer role cannot delete projects
    res = client.delete("/api/projects/vault-gateway", headers={"Authorization": f"Bearer {viewer_token}"})
    assert res.status_code == 403

def test_project_crud(client: TestClient, admin_token: str):
    # Create project
    res = client.post(
        "/api/projects",
        json={
            "name": "Billing Service",
            "description": "Core invoice and payment processor",
            "repository_url": "https://github.com/buildvault/billing-service",
            "repository_provider": "github",
            "default_branch": "main"
        },
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res.status_code == 201
    p_data = res.json()
    assert p_data["name"] == "Billing Service"
    assert p_data["slug"] == "billing-service"
    project_id = p_data["id"]

    # Get project
    res = client.get(f"/api/projects/{project_id}", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200

    # Create CI token for project
    res = client.post(
        f"/api/projects/{project_id}/ci-tokens",
        json={"project_id": project_id, "name": "github-actions-ci"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res.status_code == 201
    ci_data = res.json()
    assert "token" in ci_data
    assert ci_data["token"].startswith("bv_ci_")

def test_artifact_upload_and_sha256(client: TestClient, dev_token: str):
    # Get a project ID
    res = client.get("/api/projects", headers={"Authorization": f"Bearer {dev_token}"})
    projects = res.json()
    assert len(projects) > 0
    p_id = projects[0]["id"]

    # Binary payload
    file_bytes = b"BuildVault-Production-Release-Binary-Content-Stream-2026"
    expected_sha256 = hashlib.sha256(file_bytes).hexdigest()

    res = client.post(
        "/api/artifacts/upload",
        data={
            "project_id": p_id,
            "name": "sample-binary",
            "version": "1.0.0",
            "commit_sha": "1234567890abcdef1234567890abcdef12345678",
            "branch": "main",
            "release_notes": "First release of sample binary"
        },
        files={"file": ("sample-binary.bin", io.BytesIO(file_bytes), "application/octet-stream")},
        headers={"Authorization": f"Bearer {dev_token}"}
    )
    assert res.status_code == 201
    art_data = res.json()
    assert art_data["sha256"] == expected_sha256
    assert art_data["verification_status"] == "verified"
    artifact_id = art_data["id"]

    # Test Stored Integrity Verification
    res_verify = client.post(
        f"/api/integrity/artifacts/{artifact_id}/verify",
        headers={"Authorization": f"Bearer {dev_token}"}
    )
    assert res_verify.status_code == 200
    v_data = res_verify.json()
    assert v_data["match"] is True
    assert v_data["status"] == "verified"
    assert v_data["calculated_sha256"] == expected_sha256

    # Test Candidate Tampering Verification (Mismatch detection)
    tampered_bytes = b"Tampered-Malicious-Modified-Binary-Payload"
    res_tamper = client.post(
        f"/api/integrity/artifacts/{artifact_id}/verify-candidate",
        files={"file": ("tampered-candidate.bin", io.BytesIO(tampered_bytes), "application/octet-stream")},
        headers={"Authorization": f"Bearer {dev_token}"}
    )
    assert res_tamper.status_code == 200
    tamper_data = res_tamper.json()
    assert tamper_data["match"] is False
    assert tamper_data["status"] == "failed"
    assert "TAMPERING DETECTED" in tamper_data["notes"]

    # Original artifact must still retain its original SHA256 and verified status!
    res_orig = client.get(f"/api/artifacts/{artifact_id}", headers={"Authorization": f"Bearer {dev_token}"})
    assert res_orig.status_code == 200
    assert res_orig.json()["sha256"] == expected_sha256

def test_ci_upload_and_scoped_credentials(client: TestClient, admin_token: str):
    # 1. Create a project and generate CI token
    p_res = client.post(
        "/api/projects",
        json={"name": "CI Target Project", "repository_url": "https://github.com/org/ci-target"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    p_id = p_res.json()["id"]

    tok_res = client.post(
        f"/api/projects/{p_id}/ci-tokens",
        json={"project_id": p_id, "name": "runner-token"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    ci_token = tok_res.json()["token"]

    # 2. Upload artifact using CI Token header
    ci_bytes = b"CI-Automated-Build-Artifact-Content"
    ci_sha = hashlib.sha256(ci_bytes).hexdigest()

    ci_upload = client.post(
        "/api/ci/artifacts/upload",
        data={
            "name": "ci-package",
            "version": "3.1.0",
            "commit_sha": "abcdef1234567890abcdef1234567890abcdef12",
            "branch": "feature/pipeline",
            "build_number": 88,
            "pipeline_name": "github-actions-build",
            "ci_provider": "github_actions",
            "builder_identity": "local-macos-runner"
        },
        files={"file": ("ci-package.tar.gz", io.BytesIO(ci_bytes), "application/gzip")},
        headers={"X-CI-Token": ci_token}
    )
    assert ci_upload.status_code == 201
    art = ci_upload.json()
    assert art["sha256"] == ci_sha
    assert art["ci_source"] == "ci:github_actions"

    # Check provenance has is_ci_verified = True
    prov_res = client.get(f"/api/builds/artifacts/{art['id']}/provenance", headers={"Authorization": f"Bearer {admin_token}"})
    assert prov_res.status_code == 200
    assert prov_res.json()["is_ci_verified"] is True

def test_release_policy_gate(client: TestClient, admin_token: str):
    # 1. Get an existing artifact
    res = client.get("/api/artifacts", headers={"Authorization": f"Bearer {admin_token}"})
    artifacts = res.json()
    assert len(artifacts) > 0
    art_id = artifacts[0]["id"]

    # 2. Check eligibility for staging
    el_res = client.get(f"/api/releases/artifacts/{art_id}/eligibility?target_environment=staging", headers={"Authorization": f"Bearer {admin_token}"})
    assert el_res.status_code == 200
    el_data = el_res.json()
    assert "eligible" in el_data
    assert "checks" in el_data

    # 3. Promote to staging
    prom_res = client.post(
        f"/api/releases/artifacts/{art_id}/promote",
        json={"target_environment": "staging", "notes": "Approved for Staging"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert prom_res.status_code == 200
    assert prom_res.json()["to_environment"] == "staging"
    assert prom_res.json()["status"] == "approved"

def test_path_traversal_protection(client: TestClient, dev_token: str):
    res = client.get("/api/projects", headers={"Authorization": f"Bearer {dev_token}"})
    p_id = res.json()[0]["id"]

    # Attempt path traversal in filename
    res = client.post(
        "/api/artifacts/upload",
        data={
            "project_id": p_id,
            "name": "exploit",
            "version": "1.0.0"
        },
        files={"file": ("../../etc/passwd", io.BytesIO(b"root:x:0:0"), "text/plain")},
        headers={"Authorization": f"Bearer {dev_token}"}
    )
    # The storage service sanitizes the filename to 'passwd' or blocks path traversal safely
    assert res.status_code in [201, 400]
    if res.status_code == 201:
        # File must be stored safely inside storage_dir
        saved_file = res.json()["file_name"]
        assert ".." not in saved_file
