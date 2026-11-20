# BuildVault — Software Artifact Integrity & Lifecycle Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Platform: macOS / Docker](https://img.shields.io/badge/Platform-macOS%20%7C%20Apple%20Silicon%20%7C%20Docker-cyan.svg)]()
[![Stack: FastAPI + React + PostgreSQL](https://img.shields.io/badge/Stack-FastAPI%20%7C%20React%20%7C%20PostgreSQL-blue.svg)]()
[![Security: SHA--256 + Trivy + Syft](https://img.shields.io/badge/Security-SHA--256%20%7C%20Trivy%20%7C%20Syft-purple.svg)]()

BuildVault is a production-style, self-hosted DevOps platform designed for managing software build artifacts, cryptographically verifying binary integrity via streaming SHA-256, tracking build provenance, generating Software Bills of Materials (SBOMs), running security vulnerability scans, and enforcing release promotion gates.

---

## Architecture Overview

```
                                      +---------------------------------------------+
                                      |            GitHub Actions CI                |
                                      |    (Local macOS Self-Hosted Runner)         |
                                      +---------------------------------------------+
                                                             |
                                                             | Scoped CI Token (bv_ci_...)
                                                             v
+-----------------------+     REST API     +-----------------------------------------+
|   React Web Console   | <=============>  |           FastAPI Core Engine           |
|  (TypeScript + Vite)  |                  | (Streaming SHA-256, Policy Gate, RBAC)  |
+-----------------------+                  +-----------------------------------------+
                                                |                   |
                     +--------------------------+                   +------------------------+
                     |                                                                       |
                     v                                                                       v
      +-----------------------------+                                         +-----------------------------+
      |     PostgreSQL Database     |                                         |  Local Filesystem Storage   |
      |   - Artifact Metadata       |                                         |   - Binary Artifacts        |
      |   - Registered SHA-256      |                                         |   - UUID-Named Files        |
      |   - Provenance Records      |                                         |   - Path Traversal Guard    |
      |   - Audit Logs (Immutable)  |                                         +-----------------------------+
      |   - Release Policies        |
      +-----------------------------+
```

---

## Strict Constraints Compliance

- **No Cloud Dependencies**: Zero AWS, Azure, GCP, or third-party cloud hosting required.
- **No Paid APIs or Subscriptions**: Purely free and open-source tooling (FastAPI, React, PostgreSQL, Docker, Syft, Trivy).
- **Apple Silicon Native**: Optimized for macOS on Apple Silicon (`arm64`) and x86_64.
- **Modular Monolith**: Single unified, maintainable architecture avoiding microservice network complexity.
- **Real Operational Data**: Real streaming SHA-256 bitstream calculation, physical binary verification on disk, and genuine tamper detection.

---

## Key Features & Capabilities

1. **Streaming SHA-256 Integrity Engine**:
   - Computes cryptographic bitstream fingerprints during chunked streaming without loading whole files into memory.
   - Physical disk recalculation verifies stored files against registered PostgreSQL hashes.
   - **Tamper Candidate Simulator**: Upload any modified candidate file against an existing registered artifact to simulate and detect unauthorized binary modification.
2. **Build Provenance & Supply Chain Origin**:
   - Records git commit SHA, branch, tag, pipeline name, CI workflow, and builder identity.
   - Cryptographically verifies CI uploads using project-scoped CI tokens (`is_ci_verified=True`).
3. **Software Bill of Materials (SBOM) Management**:
   - Integrates Syft CLI where available with automatic fallback archive package parser.
   - Exports CycloneDX 1.5 JSON manifests detailing components, packages, versions, licenses, and PURLs.
4. **Security Vulnerability Scanning**:
   - Integrates Trivy CLI with curated offline CVE reference matching (e.g., Log4Shell, Spring4Shell, Lodash Prototype Pollution, Axios CSRF).
   - Categorizes findings across Critical, High, Medium, and Low severity.
5. **Release Lifecycle & Environment Matrix**:
   - Manages stage transitions: **Development -> Staging -> Production**.
   - **Core Lifecycle Invariant**: Promotes the exact same verified binary across environments without rebuilding.
   - **Configurable Backend Policy Engine**: Enforces mandatory checks (verified SHA-256, recorded provenance, attached SBOM, and maximum critical/high CVE thresholds).
6. **Central Immutable Audit Trail**:
   - Logs uploads, downloads, verifications, tampering events, releases, scans, and authentication events with actor, timestamp, IP, and details.
7. **Filesystem Storage Management**:
   - Real-time disk allocation statistics, project breakdown, format breakdown, and 90-day unreleased retention cleanup preview. Active releases are permanently protected from deletion.

---

## Quickstart: Docker Compose

Launch the complete stack (PostgreSQL + FastAPI Backend + React Web UI) with one command:

```bash
# Clone or navigate to the repository
cd BuildVault

# Build and start all services
docker compose up --build
```

### Access Points:
- **Web Console**: [http://localhost:3000](http://localhost:3000)
- **API Server**: [http://localhost:8000](http://localhost:8000)
- **Interactive OpenAPI/Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check**: [http://localhost:8000/api/health](http://localhost:8000/api/health)

### Default Demo Credentials:
| Role | Username | Password | Access Level |
|---|---|---|---|
| **Administrator** | `admin` | `Admin123!` | Full administrative control, policies, delete |
| **Developer** | `developer` | `Dev123!` | Upload artifacts, verify, promote releases |
| **Viewer** | `viewer` | `View123!` | Read-only inspection & verification |

---

## Local Development (Without Docker)

You can run both backend and frontend directly on macOS:

### 1. Backend (FastAPI)
```bash
cd backend
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./venv/bin/python -m app.seed
./venv/bin/uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173).

---

## GitHub Actions & Self-Hosted Runner Integration

Because BuildVault runs locally, GitHub Actions jobs run via a **local self-hosted runner** directly on your Mac, communicating seamlessly with `http://localhost:8000`.

### Runner Setup:
1. In your GitHub repository: **Settings -> Actions -> Runners -> New self-hosted runner**.
2. Select **macOS** and **ARM64**. Download and start the runner:
   ```bash
   ./run.sh
   ```
3. In BuildVault, open **Projects -> Your Project -> CI Tokens -> Generate CI Token**.
4. In GitHub repo: **Settings -> Secrets -> Actions -> New Secret** (`BUILDVAULT_CI_TOKEN`).
5. Run the sample workflow in `sample-app/.github/workflows/ci.yml`.

### Direct CLI Script Test:
```bash
cd sample-app
export BUILDVAULT_URL="http://localhost:8000"
export BUILDVAULT_CI_TOKEN="bv_ci_YOUR_COPIED_TOKEN"
./build.sh 1.0.0
```

---

## Standalone Developer CLI (`cli/bv`)

BuildVault includes a zero-external-dependency, self-contained Python CLI tool located at `cli/bv`. It runs out of the box on macOS using Python standard libraries:

```bash
# Display help and available commands
./cli/bv --help

# Authenticate with BuildVault
./cli/bv login --url http://localhost:8000 -u admin -p Admin123!

# List projects and artifacts
./cli/bv projects list
./cli/bv artifacts list

# Upload an artifact with automated streaming SHA-256 calculation
./cli/bv artifacts upload --file ./dist/app.tar.gz --project-id <PROJECT_ID> --version 1.0.0

# Cryptographically verify the stored physical binary on disk
./cli/bv verify --id <ARTIFACT_ID>

# Simulate a 1-bit supply-chain mutation attack to test detection
./cli/bv tamper-sim --id <ARTIFACT_ID>

# Generate or export CycloneDX 1.5 SBOM
./cli/bv sbom --id <ARTIFACT_ID> --generate --export ./sbom.json

# Promote verified artifact through policy gates
./cli/bv promote --id <ARTIFACT_ID> --target production
```

---

## One-Click Automated End-to-End Demo (`demo.sh`)

To see the entire BuildVault security lifecycle in action:
- Database initialization and seeding
- CLI authentication
- Real physical binary compilation and streaming upload
- Cryptographic SHA-256 on-disk verification
- CycloneDX 1.5 SBOM extraction
- Single-bit supply-chain mutation simulation
- Cryptographic mismatch detection logged to immutable audit trail
- Release policy gate blocking promotion of compromised artifacts

Run the executable script:
```bash
./demo.sh
```

---

## Running the Automated Test Suite

### Backend Pytest Tests (14 test suites covering Auth, CRUD, Streaming SHA-256, Candidate Tampering, CI Tokens, Release Gates, Path Traversal Protection, Extended Scans, SBOM Comparison, and Full Demo Lifecycle):
```bash
cd backend
PYTHONPATH=. ./venv/bin/pytest -v
```

### Frontend Build & Typecheck:
```bash
cd frontend
npm run build
```

---

## REST API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/auth/login` | `POST` | Authenticate and obtain JWT Bearer token |
| `/api/auth/token` | `POST` | OAuth2 password request form token endpoint |
| `/api/auth/me` | `GET` | Get authenticated user profile & role |
| `/api/projects` | `GET / POST` | List or create registered projects |
| `/api/projects/{id}/ci-tokens` | `POST` | Generate project-scoped CI credential |
| `/api/artifacts` | `GET / POST` | List or upload artifacts with real-time SHA-256 |
| `/api/artifacts/upload` | `POST` | Multipart upload with real-time SHA-256 calculation |
| `/api/artifacts/{id}/download` | `GET` | Secure binary file download |
| `/api/integrity/artifacts/{id}/verify` | `POST` | Recalculate physical disk SHA-256 against registered hash |
| `/api/integrity/artifacts/{id}/verify-candidate` | `POST` | Test uploaded candidate file against registered fingerprint |
| `/api/integrity/artifacts/{id}/simulate-tamper` | `POST` | Simulate 1-bit supply-chain mutation and test detection |
| `/api/ci/artifacts/upload` | `POST` | CI pipeline authenticated binary & provenance upload |
| `/api/sbom/artifacts/{id}/generate` | `POST` | Generate CycloneDX 1.5 JSON manifest |
| `/api/sbom/compare` | `GET` | Compare two SBOMs (diff added, removed, changed dependencies) |
| `/api/security/artifacts/{id}/scan` | `POST` | Run CVE vulnerability scan |
| `/api/releases/artifacts/{id}/promote` | `POST` | Promote artifact through release gates |
| `/api/audit` | `GET` | Query append-only audit log stream |
| `/api/storage/overview` | `GET` | Storage allocation & disk metrics |
