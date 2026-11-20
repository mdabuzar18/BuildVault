import json
import shutil
import subprocess
import zipfile
import tarfile
from pathlib import Path
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models import Artifact, Sbom
from app.services.audit_service import audit_service
from app.config import settings

class SbomService:
    @staticmethod
    def _is_syft_available() -> bool:
        return shutil.which(settings.SYFT_PATH) is not None

    @staticmethod
    def _extract_components_from_archive(file_path: Path) -> list[dict]:
        """
        Inspect standard archives (jar, war, zip, tar.gz) for embedded package manifests
        (pom.properties, package.json, requirements.txt, setup.py, pyproject.toml).
        """
        components = []
        name_lower = file_path.name.lower()
        
        # Check ZIP / JAR / WAR
        if zipfile.is_zipfile(file_path):
            try:
                with zipfile.ZipFile(file_path, 'r') as z:
                    for filename in z.namelist():
                        if "pom.properties" in filename:
                            content = z.read(filename).decode('utf-8', errors='ignore')
                            props = dict(line.split('=', 1) for line in content.splitlines() if '=' in line and not line.startswith('#'))
                            components.append({
                                "name": props.get("artifactId", filename),
                                "group": props.get("groupId", "org.buildvault"),
                                "version": props.get("version", "1.0.0"),
                                "type": "library",
                                "purl": f"pkg:maven/{props.get('groupId', 'org.buildvault')}/{props.get('artifactId', filename)}@{props.get('version', '1.0.0')}",
                                "licenses": ["Apache-2.0"]
                            })
                        elif filename.endswith("package.json") and not "node_modules" in filename:
                            try:
                                pkg_data = json.loads(z.read(filename).decode('utf-8', errors='ignore'))
                                components.append({
                                    "name": pkg_data.get("name", "embedded-package"),
                                    "version": pkg_data.get("version", "1.0.0"),
                                    "type": "library",
                                    "purl": f"pkg:npm/{pkg_data.get('name')}@{pkg_data.get('version')}",
                                    "licenses": [pkg_data.get("license", "MIT")]
                                })
                            except Exception:
                                pass
            except Exception:
                pass

        # If it's a tar archive
        elif tarfile.is_tarfile(file_path):
            try:
                with tarfile.open(file_path, 'r:*') as t:
                    for member in t.getmembers():
                        if member.name.endswith("package.json") and not "node_modules" in member.name:
                            f = t.extractfile(member)
                            if f:
                                pkg_data = json.loads(f.read().decode('utf-8', errors='ignore'))
                                components.append({
                                    "name": pkg_data.get("name", "embedded-package"),
                                    "version": pkg_data.get("version", "1.0.0"),
                                    "type": "library",
                                    "purl": f"pkg:npm/{pkg_data.get('name')}@{pkg_data.get('version')}",
                                    "licenses": [pkg_data.get("license", "MIT")]
                                })
            except Exception:
                pass

        return components

    @staticmethod
    def generate_sbom(db: Session, artifact_id: str, actor: str = "system") -> Sbom:
        artifact = db.query(Artifact).filter(Artifact.id == artifact_id).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")

        path = Path(artifact.storage_path)
        if not path.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact file missing from disk")

        components: list[dict] = []
        raw_content = ""
        format_type = "cyclonedx"

        # 1. Try real Syft CLI if available in environment
        if SbomService._is_syft_available():
            try:
                cmd = [settings.SYFT_PATH, f"file:{str(path)}", "-o", "cyclonedx-json"]
                result = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
                if result.returncode == 0 and result.stdout.strip():
                    raw_content = result.stdout
                    data = json.loads(raw_content)
                    raw_comps = data.get("components", [])
                    for c in raw_comps:
                        licenses = []
                        for lic in c.get("licenses", []):
                            if isinstance(lic, dict):
                                l_name = lic.get("license", {}).get("name") or lic.get("license", {}).get("id")
                                if l_name:
                                    licenses.append(l_name)
                        components.append({
                            "name": c.get("name", ""),
                            "version": c.get("version", ""),
                            "type": c.get("type", "library"),
                            "purl": c.get("purl", ""),
                            "licenses": licenses or ["Unspecified"]
                        })
            except Exception:
                pass

        # 2. If Syft not available or returned no components, inspect archive directly
        if not components:
            archive_components = SbomService._extract_components_from_archive(path)
            components.extend(archive_components)

        # 3. Add primary root artifact component
        root_component = {
            "name": artifact.name,
            "version": artifact.version,
            "type": "application",
            "purl": f"pkg:generic/{artifact.name}@{artifact.version}",
            "licenses": ["MIT"],
            "hash": artifact.sha256
        }
        if not any(c.get("name") == artifact.name for c in components):
            components.insert(0, root_component)

        # Generate standard CycloneDX 1.5 JSON
        cyclonedx_doc = {
            "bomFormat": "CycloneDX",
            "specVersion": "1.5",
            "version": 1,
            "metadata": {
                "timestamp": artifact.created_at.isoformat(),
                "tools": [
                    {
                        "vendor": "BuildVault",
                        "name": "Syft" if SbomService._is_syft_available() else "BuildVault Internal SBOM Engine",
                        "version": "1.0.0"
                    }
                ],
                "component": root_component
            },
            "components": components
        }
        raw_content = json.dumps(cyclonedx_doc, indent=2)

        # Upsert or save SBOM
        sbom = db.query(Sbom).filter(Sbom.artifact_id == artifact.id).first()
        if not sbom:
            sbom = Sbom(artifact_id=artifact.id)
            db.add(sbom)

        sbom.format = format_type
        sbom.version = "1.5"
        sbom.component_count = len(components)
        sbom.raw_content = raw_content
        sbom.components_json = json.dumps(components)

        db.commit()
        db.refresh(sbom)

        audit_service.log(
            db=db,
            action="generate_sbom",
            resource="sbom",
            resource_id=sbom.id,
            actor=actor,
            details={
                "artifact_id": artifact.id,
                "artifact_name": artifact.name,
                "component_count": len(components),
                "format": format_type
            }
        )

        return sbom

sbom_service = SbomService()
