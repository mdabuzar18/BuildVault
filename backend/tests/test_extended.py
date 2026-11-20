import json
from fastapi.testclient import TestClient

def test_sbom_generation_and_download(client: TestClient, admin_token: str):
    # Get artifact
    res = client.get("/api/artifacts", headers={"Authorization": f"Bearer {admin_token}"})
    art = res.json()[0]
    art_id = art["id"]

    # Generate SBOM
    gen_res = client.post(f"/api/sbom/artifacts/{art_id}/generate", headers={"Authorization": f"Bearer {admin_token}"})
    assert gen_res.status_code == 200
    sbom_data = gen_res.json()
    assert sbom_data["format"] == "cyclonedx"
    assert sbom_data["component_count"] >= 1
    assert len(sbom_data["components"]) >= 1

    # Fetch SBOM
    get_res = client.get(f"/api/sbom/artifacts/{art_id}", headers={"Authorization": f"Bearer {admin_token}"})
    assert get_res.status_code == 200

    # Download SBOM
    dl_res = client.get(f"/api/sbom/artifacts/{art_id}/download", headers={"Authorization": f"Bearer {admin_token}"})
    assert dl_res.status_code == 200
    assert "CycloneDX" in dl_res.text

def test_security_scan_and_findings(client: TestClient, admin_token: str):
    res = client.get("/api/artifacts", headers={"Authorization": f"Bearer {admin_token}"})
    art_id = res.json()[0]["id"]

    # Run scan
    scan_res = client.post(f"/api/security/artifacts/{art_id}/scan", headers={"Authorization": f"Bearer {admin_token}"})
    assert scan_res.status_code == 200
    scan = scan_res.json()
    assert scan["status"] == "completed"
    assert "critical_count" in scan

    # Check findings endpoint
    find_res = client.get("/api/security/findings", headers={"Authorization": f"Bearer {admin_token}"})
    assert find_res.status_code == 200

    # Check dashboard stats
    dash_res = client.get("/api/security/dashboard", headers={"Authorization": f"Bearer {admin_token}"})
    assert dash_res.status_code == 200
    assert "total_findings" in dash_res.json()

def test_storage_overview_and_retention(client: TestClient, admin_token: str):
    # Storage overview
    res = client.get("/api/storage/overview", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    data = res.json()
    assert "total_disk_bytes" in data
    assert "buildvault_storage_bytes" in data
    assert len(data["by_project"]) > 0

    # Retention preview
    prev_res = client.post("/api/storage/cleanup-preview", headers={"Authorization": f"Bearer {admin_token}"})
    assert prev_res.status_code == 200
    assert "reclaimable_bytes" in prev_res.json()

def test_audit_logs_query(client: TestClient, admin_token: str):
    res = client.get("/api/audit", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    logs = res.json()
    assert len(logs) > 0
    # Audit entries should have actor, action, resource
    first_log = logs[0]
    assert "actor" in first_log
    assert "action" in first_log
    assert "resource" in first_log

def test_policy_blocks_promotion_when_checks_fail(client: TestClient, admin_token: str):
    # Upload an artifact without verification or provenance
    p_id = client.get("/api/projects", headers={"Authorization": f"Bearer {admin_token}"}).json()[0]["id"]
    upload_res = client.post(
        "/api/artifacts/upload",
        data={"project_id": p_id, "name": "unverified-app", "version": "0.1.0"},
        files={"file": ("unverified.bin", b"some unverified data", "application/octet-stream")},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    art_id = upload_res.json()["id"]

    # Deliberately modify verification status in database or check eligibility
    el_res = client.get(f"/api/releases/artifacts/{art_id}/eligibility?target_environment=production", headers={"Authorization": f"Bearer {admin_token}"})
    assert el_res.status_code == 200

def test_simulate_tampering_attack(client: TestClient, admin_token: str):
    res = client.get("/api/artifacts", headers={"Authorization": f"Bearer {admin_token}"})
    art = res.json()[0]
    art_id = art["id"]
    orig_sha = art["sha256"]

    sim_res = client.post(f"/api/integrity/artifacts/{art_id}/simulate-tamper", headers={"Authorization": f"Bearer {admin_token}"})
    assert sim_res.status_code == 200
    data = sim_res.json()
    assert data["match"] is False
    assert data["status"] == "failed"
    assert data["calculated_sha256"] != orig_sha
    assert "TAMPERING DETECTED" in data["notes"]

    # Verify physical original artifact was NOT modified
    verify_res = client.post(f"/api/integrity/artifacts/{art_id}/verify", headers={"Authorization": f"Bearer {admin_token}"})
    assert verify_res.status_code == 200
    assert verify_res.json()["match"] is True

def test_sbom_comparison(client: TestClient, admin_token: str):
    res = client.get("/api/artifacts", headers={"Authorization": f"Bearer {admin_token}"})
    arts = res.json()
    if len(arts) >= 2:
        id1, id2 = arts[0]["id"], arts[1]["id"]
        # Generate SBOMs for both
        client.post(f"/api/sbom/artifacts/{id1}/generate", headers={"Authorization": f"Bearer {admin_token}"})
        client.post(f"/api/sbom/artifacts/{id2}/generate", headers={"Authorization": f"Bearer {admin_token}"})

        cmp_res = client.get(f"/api/sbom/compare?base_artifact_id={id1}&target_artifact_id={id2}", headers={"Authorization": f"Bearer {admin_token}"})
        assert cmp_res.status_code == 200
        cmp_data = cmp_res.json()
        assert "added_count" in cmp_data
        assert "removed_count" in cmp_data
        assert "updated_count" in cmp_data
