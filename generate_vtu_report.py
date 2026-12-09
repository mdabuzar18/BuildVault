#!/usr/bin/env python3
"""
VTU / DSATM DevOps Mini Project (MMC335) Report Generator for BuildVault.
Generates a comprehensive 10+ page academic project report in both:
  1. BuildVault_VTU_Mini_Project_Report.docx (Editable Word Document)
  2. BuildVault_VTU_Mini_Project_Report.pdf  (Print-Ready PDF with accurate TOC page numbers)
"""

import os
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable, Image as RLImage
)
from reportlab.pdfgen import canvas
from PIL import Image as PILImage

BASE_DIR = "/Users/abuzar/Downloads/BuildVault"
DOCX_PATH = os.path.join(BASE_DIR, "BuildVault_VTU_Mini_Project_Report.docx")
PDF_PATH = os.path.join(BASE_DIR, "BuildVault_VTU_Mini_Project_Report.pdf")
SCREENSHOTS_DIR = os.path.join(BASE_DIR, "screenshots")


REPORT_META = {
    "university": "VISVESVARAYA TECHNOLOGICAL UNIVERSITY",
    "location": "BELGAUM - 590014",
    "course": "DevOps Mini Project (MMC335)",
    "title": "BuildVault — Software Artifact Integrity & Lifecycle Platform",
    "degree_stmt": (
        "A Mini-project report submitted in partial fulfilment of the requirements "
        "for the award of the degree of Master of Computer Application of "
        "Visvesvaraya Technological University, Belgaum"
    ),
    "students": [
        "Mohammed Abuzar (1DT25MC030)",
        "Mohith Raj M (1DT25MC032)",
        "Rohith S (1DT25MC052)",
    ],
    "guide_title": "Assistant Professor",
    "guide_name": "Ushashree R.",
    "guide_dept": "Dept. Of MCA, DSATM",
    "dept": "Department of Master of Computer Applications",
    "college": "DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT",
    "address": "Opp. Art of Living, Udayapura, Kanakpura Road, Bangalore – 560 082",
    "affiliation": "Affiliated to Visvesvaraya Technological University, Belagavi and Approved by AICTE, New Delhi, NAAC A+",
    "year": "2025-2026",
}

SECTIONS = {
    "1. Introduction": {
        "blocks": [
            {"type": "h2", "text": "1.1 Background & Motivation"},
            {"type": "p", "text": (
                "In modern software engineering, DevOps pipelines bridge the gap between rapid application development and "
                "reliable production operations. While continuous integration (CI) tools automate compiling source code, "
                "executing unit tests, and packaging deliverables (such as JAR, WAR, ZIP, and TAR.GZ archives), a critical "
                "security and governance gap often remains after a build completes: how do engineering teams cryptographically "
                "prove that a binary deployed to production is the exact, untampered artifact produced by a trusted CI build?"
            )},
            {"type": "p", "text": (
                "Conventional file servers and basic storage buckets lack build provenance, automated Software Bill of Materials "
                "(SBOM) generation, vulnerability gating, and cryptographic verification history. When artifacts move manually or "
                "through ad-hoc scripts across Development, Staging, and Production environments, organizations lose visibility "
                "into who built the binary, which Git commit it originated from, what third-party libraries it bundles, and "
                "whether its contents were altered in transit or on disk."
            )},
            {"type": "h2", "text": "1.2 Overview of BuildVault"},
            {"type": "p", "text": (
                "BuildVault — Software Artifact Integrity & Lifecycle Platform is a self-hosted, production-style DevOps platform "
                "designed to solve software artifact traceability, cryptographic integrity verification, build provenance tracking, "
                "SBOM management, vulnerability scanning, and policy-driven release promotion. Unlike cloud-hosted proprietary "
                "registries that introduce vendor lock-in, recurring subscription costs, and external network dependencies, "
                "BuildVault runs completely locally on macOS (including Apple Silicon ARM64) using Docker Compose and free, "
                "open-source technologies."
            )},
            {"type": "h2", "text": "1.3 System Architecture & Modular Monolith Design"},
            {"type": "p", "text": (
                "BuildVault is engineered using a high-cohesion Modular Monolith architecture. Instead of splitting core domains "
                "into complex distributed microservices that consume excessive resources and complicate local deployment, all backend "
                "services run within a unified FastAPI application structured into clean service and router layers. Relational "
                "metadata is persisted in PostgreSQL 16 (with persistent Docker volumes), while physical binary files are stored "
                "in a decoupled, UUID-named local filesystem directory protected against path-traversal attacks."
            )},
            {"type": "code", "caption": "Figure 1.1: BuildVault High-Level System Architecture", "text": (
                "  +-------------------------------------------------------------------+\n"
                "  |     GitHub Actions CI (Local macOS Self-Hosted ARM64 Runner)      |\n"
                "  +---------------------------------+---------------------------------+\n"
                "                                    | Scoped CI Token (bv_ci_...)\n"
                "                                    v\n"
                "  +---------------------+    +----------------------------------------+\n"
                "  |  React 19 Web UI    |<==>|          FastAPI Core Engine           |\n"
                "  |  (TypeScript+Vite)  |    | - 64KB Streaming SHA-256 Hasher        |\n"
                "  +---------------------+    | - Release Policy Gate Engine           |\n"
                "  |  Developer CLI      |<==>| - RBAC Auth (JWT) & Audit Logger       |\n"
                "  |  (cli/bv)           |    | - Syft SBOM & Trivy CVE Scanners       |\n"
                "  +---------------------+    +-------------------+--------------------+\n"
                "                                                 |\n"
                "                   +-----------------------------+-----------------------------+\n"
                "                   v                                                           v\n"
                "  +---------------------------------+         +---------------------------------+\n"
                "  |       PostgreSQL 16 DB          |         |    Local Filesystem Storage     |\n"
                "  | - Projects, Artifacts, Builds   |         | - UUID-named Binary Files       |\n"
                "  | - Registered SHA-256 Hashes     |         | - Path Traversal Guard          |\n"
                "  | - SBOMs, Scans, Audit Logs      |         | - Separate Temp & Data Dirs     |\n"
                "  +---------------------------------+         +---------------------------------+"
            )},
            {"type": "table", "caption": "Table 1.1: BuildVault Technology Stack Overview", "headers": ["Layer", "Technologies Used", "Role in Platform"], "rows": [
                ["Frontend Console", "React 19, TypeScript, Vite, Tailwind CSS, Lucide, Recharts", "Dark-mode developer UI, metrics, provenance DAG, SBOM diffing, Cmd+K palette"],
                ["Backend API", "Python 3.12/3.15, FastAPI, SQLAlchemy 2.0, Pydantic, PyJWT", "REST APIs, 64KB streaming SHA-256 engine, RBAC, policy gate evaluation"],
                ["Database", "PostgreSQL 16 (Dockerized + Persistent Volumes)", "Stores users, projects, artifact metadata, hashes, SBOMs, CVEs, audit logs"],
                ["Artifact Storage", "Local Filesystem (UUID-named binary storage)", "Decoupled binary store with filename sanitization & path-traversal guard"],
                ["DevOps & Security", "Docker Compose, GitHub Actions Self-Hosted, Syft, Trivy", "Local container orchestration, CycloneDX 1.5 SBOMs, CVE scanning"],
                ["CLI & Testing", "Python stdlib CLI (cli/bv), Pytest, FastAPI TestClient", "Terminal automation and 14 automated API/security integration tests"],
            ]},
        ]
    },
    "2. Objective": {
        "blocks": [
            {"type": "h2", "text": "2.1 Primary Goal"},
            {"type": "p", "text": (
                "The primary objective of the BuildVault DevOps Mini Project (MMC335) is to design, implement, containerize, "
                "and verify an end-to-end self-hosted software artifact integrity and release lifecycle platform. The system "
                "must enforce cryptographic trust from source commit to production release without relying on any cloud provider, "
                "paid API, or external SaaS subscription."
            )},
            {"type": "h2", "text": "2.2 Specific Functional & Security Objectives"},
            {"type": "bullets", "items": [
                "Project & Repository Governance: Enable teams to register software projects, configure repository URLs and default branches, and issue project-scoped CI credentials (bv_ci_...) for automated build pipelines.",
                "Streaming SHA-256 Integrity Engine: Compute cryptographic SHA-256 fingerprints on the fly in 64KB chunks during artifact ingestion without loading large binaries into system memory, and re-verify stored physical files on disk against recorded PostgreSQL hashes.",
                "Tamper Detection & Simulation: Provide a safe verification workflow to test candidate binaries and simulate single-bit (XOR 0x01) supply-chain mutations, immediately flagging mismatches in verification history and audit logs without corrupting original stored binaries.",
                "Build Provenance & CI/CD Integration: Track source commit SHAs, branches, tags, build numbers, workflow names, and builder identities, integrating seamlessly with a local macOS self-hosted GitHub Actions runner.",
                "SBOM Generation & Dependency Diffing: Generate standards-compliant CycloneDX 1.5 JSON Software Bills of Materials using Syft CLI (with an embedded archive manifest fallback parser) and compare SBOMs across versions to detect added, removed, or upgraded packages.",
                "Vulnerability Scanning: Integrate Trivy CLI and curated offline CVE reference matching to detect Critical, High, Medium, and Low severity vulnerabilities in build artifacts.",
                "Policy-Gated Release Promotion: Enforce the core DevOps invariant of promoting the exact same verified binary across Development, Staging, and Production environments without rebuilding, blocking any artifact that fails integrity, provenance, SBOM, or CVE policies.",
                "Immutable Audit Logging & Storage Control: Maintain an append-only audit trail of all logins, uploads, verifications, tampering alerts, and promotions, alongside real-time disk usage and 90-day unreleased retention cleanup previews.",
            ]},
            {"type": "h2", "text": "2.3 Strict Engineering & Deployment Constraints"},
            {"type": "p", "text": (
                "To ensure BuildVault remains portable, cost-free, and suitable for local Apple Silicon development and academic "
                "evaluation, the platform adheres to strict architectural constraints summarized in Table 2.1."
            )},
            {"type": "table", "caption": "Table 2.1: Strict Project Constraints & Compliance Verification", "headers": ["Constraint Category", "Requirement", "Implementation Compliance"], "rows": [
                ["Cloud Independence", "Zero AWS, Azure, GCP, or cloud hosting", "100% local execution via Docker Compose & local filesystem"],
                ["Cost & Licensing", "Zero paid APIs or subscriptions", "Built exclusively with MIT/Apache/PostgreSQL open-source tools"],
                ["Hardware Target", "Compatible with macOS Apple Silicon (ARM64)", "Native ARM64 Docker images & Python psycopg3 binary wheels"],
                ["Architecture", "Modular Monolith (no microservices)", "Single FastAPI backend with modular service/router separation"],
                ["Operational Integrity", "No fake/hardcoded operational data", "Real 64KB file streaming, real disk storage, explicit seed script"],
            ]},
        ]
    },
    "3. Identification of Real-Life Problem": {
        "blocks": [
            {"type": "h2", "text": "3.1 Real-World Software Supply-Chain Challenges"},
            {"type": "p", "text": (
                "Software supply-chain security has emerged as one of the most critical challenges in enterprise DevOps. "
                "High-profile incidents such as SolarWinds, Codecov, and Log4Shell demonstrated that modern attackers "
                "increasingly target build pipelines, artifact repositories, and third-party open-source dependencies rather "
                "than attacking hardened production servers directly."
            )},
            {"type": "p", "text": (
                "By examining typical CI/CD and release workflows in software teams, five recurring real-life operational "
                "problems were identified:"
            )},
            {"type": "bullets", "items": [
                "1. Silent Binary Tampering & Post-Build Mutation: Once a build job outputs a JAR, ZIP, or TAR.GZ archive, files are frequently transferred across scripts, shared directories, or deployment servers without cryptographic re-verification. Even a single-bit modification—whether caused by disk corruption or malicious injection—can compromise production systems.",
                "2. Missing Build Provenance (Orphaned Artifacts): Operations engineers often receive compiled binaries without knowing which Git commit SHA, branch, CI workflow, or builder produced them. During a production incident, tracing a faulty or vulnerable binary back to exact source code becomes slow and error-prone.",
                "3. Non-Deterministic Rebuilding Across Environments: Many teams recompile source code separately for Staging and Production. Rebuilding introduces subtle differences in transitive dependencies and compiler outputs, violating the core DevOps principle that the exact tested binary must be promoted.",
                "4. Opaque Third-Party Dependencies: Without an automated Software Bill of Materials (SBOM), teams cannot quickly determine whether a newly disclosed CVE (such as Log4Shell or jackson-databind deserialization flaws) affects deployed artifacts, nor can they diff dependency changes between releases.",
                "5. Cloud Vendor Lock-In & Cost Barriers: Commercial artifact registries and supply-chain security platforms often require cloud hosting (AWS, Azure, GCP) or expensive enterprise licenses, making them impractical for local, air-gapped, or resource-constrained engineering teams.",
            ]},
            {"type": "h2", "text": "3.2 Problem-to-Solution Traceability"},
            {"type": "table", "caption": "Table 3.1: Mapping Real-Life DevOps Problems to BuildVault Solutions", "headers": ["Identified Real-Life Problem", "BuildVault Architectural Solution"], "rows": [
                ["Silent binary tampering on disk or in transit", "64KB streaming SHA-256 registration + physical disk re-verification + tamper simulator"],
                ["Untraceable binaries with unknown origin", "Immutable Provenance records linking Commit SHA, Branch, CI Workflow & Scoped Tokens"],
                ["Inconsistent rebuilds across environments", "Single-binary promotion model (Development -> Staging -> Production) without rebuilding"],
                ["Uncontrolled deployment of vulnerable builds", "Automated Backend Release Policy Engine blocking failed integrity or CVE thresholds"],
                ["Lack of dependency visibility across releases", "CycloneDX 1.5 SBOM generator + /api/sbom/compare dependency diffing tool"],
                ["Cloud dependency and SaaS cost lock-in", "100% local Docker Compose stack (PostgreSQL + FastAPI + React) for macOS Apple Silicon"],
            ]},
            {"type": "h2", "text": "3.3 Threat Model & Attack Vectors Mitigated"},
            {"type": "p", "text": (
                "Table 3.2 details specific security threat vectors evaluated during the design of BuildVault and the exact "
                "defensive controls implemented in the backend."
            )},
            {"type": "table", "caption": "Table 3.2: Security Threat Vectors & Defensive Controls", "headers": ["Threat Vector", "Attack Mechanism", "BuildVault Mitigation Control"], "rows": [
                ["Path Traversal Upload", "Malicious filename like ../../etc/passwd", "Filename sanitization via storage_service._sanitize_filename() + UUID disk names"],
                ["Binary Substitution", "Replacing artifact file on disk post-upload", "On-demand SHA-256 recalculation against immutable PostgreSQL fingerprint"],
                ["Unauthorized Promotion", "Promoting unverified or high-CVE build", "Backend ReleasePolicyEngine blocks promotion with HTTP 400 & audit log"],
                ["Privilege Escalation", "Viewer role attempting delete/promote", "JWT Bearer RBAC middleware (require_role(['admin', 'developer']))"],
                ["Spoofed CI Ingestion", "Unauthenticated pipeline pushing binaries", "Project-scoped CI tokens (bv_ci_...) verified per upload & tagged is_ci_verified"],
            ]},
        ]
    },
    "4. Result": {
        "blocks": [
            {"type": "h2", "text": "4.1 Database Schema & Persistence Layer"},
            {"type": "p", "text": (
                "The BuildVault platform was successfully implemented with a normalized relational schema managed via SQLAlchemy 2.0 "
                "on PostgreSQL 16 (and SQLite for fast isolated unit testing). All 15 core entities work together to guarantee full "
                "traceability from user authentication and project registration to binary storage, verification, and release promotion."
            )},
            {"type": "table", "caption": "Table 4.1: Core Database Entities & Responsibilities", "headers": ["Model / Table", "Key Attributes", "Purpose"], "rows": [
                ["User", "id, username, email, hashed_password, role", "RBAC authentication (admin, developer, viewer)"],
                ["Project", "id, name, slug, repository_url, default_branch", "Organizes repositories, builds, artifacts, and CI tokens"],
                ["Artifact", "id, name, version, file_type, file_size, sha256, storage_path", "Tracks binary metadata, registered hash, and stage"],
                ["Build & Provenance", "build_number, commit_sha, branch, ci_workflow, is_ci_verified", "Records verifiable CI/CD origin and supply-chain lineage"],
                ["VerificationRecord", "original_sha256, calculated_sha256, status, notes", "Stores historical pass/fail integrity checks and tamper tests"],
                ["Sbom", "format (cyclonedx), version (1.5), component_count, raw_content", "Stores extracted CycloneDX 1.5 JSON manifests"],
                ["SecurityScan & Finding", "scanner_name, critical/high/medium/low counts, cve_id", "Indexes Trivy & offline CVE vulnerability findings"],
                ["Release & Promotion", "environment, status, from_environment, to_environment", "Tracks immutable promotion history across Dev/Staging/Prod"],
                ["ReleasePolicy", "require_integrity_verified, require_provenance, max_critical_vulns", "Configures automated backend release promotion gates"],
                ["AuditLog", "actor, action, resource, status, details_json, ip_address", "Append-only immutable security and operational audit trail"],
            ]},
            {"type": "h2", "text": "4.2 Backend REST API & Policy Engine"},
            {"type": "p", "text": (
                "The FastAPI backend exposes 12 modular REST API routers. Every upload streams in 64KB chunks directly to UUID-named "
                "files on disk while computing the SHA-256 hash on the fly. During release promotion, the ReleasePolicyEngine evaluates "
                "four sequential checks: (1) Integrity Verification status, (2) Build Provenance presence, (3) SBOM availability, "
                "and (4) Vulnerability thresholds (defaulting to 0 Critical and max 2 High CVEs). If any required gate fails, "
                "promotion is rejected with HTTP 400 and logged to the audit stream."
            )},
            {"type": "table", "caption": "Table 4.2: Implemented BuildVault REST API Endpoints", "headers": ["API Router Prefix", "Key Endpoints", "Functionality"], "rows": [
                ["/api/auth", "POST /login, /token, GET /me, /users", "JWT authentication, OAuth2 token form, RBAC user management"],
                ["/api/projects", "GET/POST /projects, POST /{id}/ci-tokens", "Project CRUD and scoped CI token generation"],
                ["/api/artifacts", "GET/POST /artifacts, POST /upload, GET /{id}/download", "Streaming artifact ingestion, search/filter, secure download"],
                ["/api/integrity", "POST /{id}/verify, /verify-candidate, /simulate-tamper", "On-disk hash check, candidate test, 1-bit mutation simulator"],
                ["/api/ci", "POST /artifacts/upload", "CI-authenticated ingestion using X-CI-Token header"],
                ["/api/sbom", "POST /{id}/generate, GET /compare", "CycloneDX 1.5 generation and cross-version SBOM diffing"],
                ["/api/security", "POST /artifacts/{id}/scan, GET /findings", "Trivy / offline CVE scanning and severity reporting"],
                ["/api/releases", "GET /releases, POST /artifacts/{id}/promote, /policies", "Environment promotion gates and configurable policy rules"],
                ["/api/audit & /storage", "GET /audit, GET /storage/overview, /retention-preview", "Immutable audit trail and local disk allocation analytics"],
                ["/api/dashboard", "GET /stats", "7-day upload trends, verification metrics, severity breakdown"],
            ]},
            {"type": "h2", "text": "4.3 Web Console, Developer CLI & CI/CD Integration"},
            {"type": "p", "text": (
                "The React 19 + TypeScript web console implements 15+ interactive pages styled in a dark charcoal/graphite theme "
                "with cyan and emerald accents. Key user workflows include the Overview Dashboard (7-day upload area chart, security "
                "bar chart, package distribution), Interactive Provenance Graph, Integrity Verification & Tamper Simulator, SBOM "
                "Explorer (supporting both single-artifact inspection and side-by-side dependency diffing), Releases & Policy Gates, "
                "and a global Cmd+K Command Palette."
            )},
            {"type": "p", "text": (
                "For terminal and automation workflows, BuildVault provides a zero-dependency Python CLI (cli/bv) supporting "
                "bv login, bv projects, bv artifacts upload/download, bv verify, bv tamper-sim, bv sbom, and bv promote. "
                "Additionally, the sample-app directory contains a complete Python microservice, build.sh packaging script, and "
                "a GitHub Actions workflow (.github/workflows/ci.yml) configured for a local macOS self-hosted runner."
            )},
            {"type": "h2", "text": "4.4 Automated Testing & End-to-End Verification Results"},
            {"type": "p", "text": (
                "BuildVault was rigorously verified using Pytest with FastAPI TestClient, TypeScript/Vite production bundling, "
                "and the automated demo.sh lifecycle script. All 14 backend integration and security tests pass with a 100% "
                "success rate, and the frontend builds cleanly with zero errors."
            )},
            {"type": "table", "caption": "Table 4.3: Automated Backend & Frontend Verification Results", "headers": ["Test Case / Build Check", "Verification Scope", "Result"], "rows": [
                ["test_auth_and_roles", "JWT login, invalid credentials (401), RBAC role enforcement (403)", "PASSED"],
                ["test_project_crud", "Project creation, listing, metadata updates, and deletion", "PASSED"],
                ["test_artifact_upload_and_sha256", "Streaming upload, physical file storage, SHA-256 verification", "PASSED"],
                ["test_ci_upload_and_scoped_credentials", "Scoped bv_ci_ token auth & automated provenance recording", "PASSED"],
                ["test_release_policy_gate", "Clean promotion across Development -> Staging -> Production", "PASSED"],
                ["test_path_traversal_protection", "Filename sanitization blocking ../../etc/passwd attacks", "PASSED"],
                ["test_sbom_generation_and_download", "CycloneDX 1.5 JSON generation and component extraction", "PASSED"],
                ["test_sbom_comparison", "SBOM diffing (added, removed, version-changed packages)", "PASSED"],
                ["test_security_scan_and_findings", "Vulnerability scanning & CVE severity categorization", "PASSED"],
                ["test_policy_blocks_promotion_when_checks_fail", "Policy engine blocking compromised/unverified artifacts (400)", "PASSED"],
                ["test_simulate_tampering_attack", "1-bit XOR mutation detection without modifying stored file", "PASSED"],
                ["test_storage_overview_and_retention", "Disk usage breakdown and 90-day retention preview", "PASSED"],
                ["test_audit_logs_query", "Append-only audit trail query and filtering", "PASSED"],
                ["test_full_demo_lifecycle", "End-to-end login, upload, verify, SBOM, tamper, policy block", "PASSED (14/14)"],
                ["Frontend Production Build", "tsc && vite build (2046 modules transformed cleanly)", "PASSED (Exit 0)"],
            ]},
            {"type": "code", "caption": "4.5 End-to-End Lifecycle Verification Output (demo.sh / test_demo_flow.py)", "text": (
                "  [1] Login as admin (JWT Bearer)          -> HTTP 200 OK\n"
                "  [2] Stream upload payment-gateway-2.1.0  -> SHA-256 registered (64 hex chars)\n"
                "  [3] Physical on-disk SHA-256 verify      -> STATUS: VERIFIED (100% match)\n"
                "  [4] Generate CycloneDX 1.5 SBOM          -> Format: cyclonedx, components indexed\n"
                "  [5] Simulate 1-bit supply-chain attack   -> STATUS: FAILED (Tampering Detected!)\n"
                "  [6] Attempt promotion to production      -> HTTP 400 BLOCKED by Release Policy Gate"
            )},
            {"type": "h2", "text": "4.6 Live Application Screenshots"},
            {"type": "p", "text": (
                "The following screenshots were captured directly from the running BuildVault web console (FastAPI backend on port 8000 "
                "and React/Vite frontend on port 5173), demonstrating live operational workflows across authentication, telemetry, "
                "artifact registration, cryptographic SHA-256 verification, SBOM generation, and release lifecycle management."
            )},
            {"type": "image", "file": "01_login.png", "caption": "Figure 4.1: BuildVault Authentication Console with Role-Based Quick Login"},
            {"type": "image", "file": "02_dashboard.png", "caption": "Figure 4.2: Overview Dashboard — Metrics, 7-Day Upload Trend, Security Findings & Activity Log"},
            {"type": "image", "file": "03_artifact_registry.png", "caption": "Figure 4.3: Artifact Registry — Registered Binaries, SHA-256 Fingerprints & Release Stages"},
            {"type": "image", "file": "04_integrity_verification.png", "caption": "Figure 4.4: Cryptographic Integrity Verification — Live On-Disk SHA-256 Bitstream Match"},
            {"type": "image", "file": "05_sbom_explorer.png", "caption": "Figure 4.5: SBOM Explorer — Generated CycloneDX 1.5 Component Manifest & License Audit"},
            {"type": "image", "file": "06_releases.png", "caption": "Figure 4.6: Release Lifecycle & Environment Matrix — Development, Staging & Production Gates"},
        ]
    },
    "5. Conclusion": {
        "blocks": [
            {"type": "h2", "text": "5.1 Summary of Achievements"},
            {"type": "p", "text": (
                "The BuildVault — Software Artifact Integrity & Lifecycle Platform successfully demonstrates how DevOps teams can "
                "establish strong cryptographic trust across the entire software delivery lifecycle using purely open-source, "
                "self-hosted infrastructure. By combining 64KB chunked streaming SHA-256 verification, verifiable build provenance, "
                "CycloneDX 1.5 SBOM generation and diffing, vulnerability scanning, and automated release policy gates inside a "
                "clean Modular Monolith, BuildVault prevents tampered or non-compliant binaries from ever reaching production."
            )},
            {"type": "h2", "text": "5.2 Strict Constraints & Operational Readiness"},
            {"type": "p", "text": (
                "All strict project constraints were satisfied: the entire system runs locally on macOS (Apple Silicon ARM64 compatible) "
                "via Docker Compose without any AWS, Azure, GCP, or paid API dependencies. Every dashboard metric, verification "
                "record, SBOM manifest, and release promotion operates on real database records and real physical files on disk. "
                "All 14 automated backend tests and the TypeScript/Vite frontend production build pass cleanly, and the standalone "
                "cli/bv tool and demo.sh script provide reproducible command-line and CI/CD workflows."
            )},
            {"type": "h2", "text": "5.3 Future Scope & Enhancements"},
            {"type": "bullets", "items": [
                "Asymmetric Key Signing (Sigstore / Cosign): Extend SHA-256 integrity checks with asymmetric cryptographic signatures and public-key attestation bundles.",
                "OIDC Workload Identity: Allow self-hosted GitHub Actions runners to authenticate using short-lived OIDC tokens in addition to static project-scoped CI tokens.",
                "Webhook & Alerting Integrations: Dispatch real-time notifications to Slack, Mattermost, or local SMTP servers whenever a tamper alert or policy gate block occurs.",
                "Container Image Registry Support: Extend artifact storage and Trivy scanning to support OCI/Docker image tarballs and multi-arch manifests.",
            ]},
        ]
    },
}


# =============================================================================
# 1. WORD DOCUMENT GENERATOR (.docx)
# =============================================================================
def set_cell_shading(cell, fill_hex):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = p.add_run("Page ")
    run.font.name = "Times New Roman"
    run.font.size = Pt(10)

    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instrText = OxmlElement('w:instrText')
    instrText.set(qn('xml:space'), 'preserve')
    instrText.text = "PAGE"
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'separate')
    fldChar3 = OxmlElement('w:fldChar')
    fldChar3.set(qn('w:fldCharType'), 'end')

    r = p.add_run()
    r.font.name = "Times New Roman"
    r.font.size = Pt(10)
    r._r.append(fldChar1)
    r._r.append(instrText)
    r._r.append(fldChar2)
    r._r.append(fldChar3)


def build_docx(page_map):
    doc = Document()

    for sec in doc.sections:
        sec.page_width = Inches(8.27)
        sec.page_height = Inches(11.69)
        sec.top_margin = Inches(1.0)
        sec.bottom_margin = Inches(1.0)
        sec.left_margin = Inches(1.0)
        sec.right_margin = Inches(1.0)
        sec.different_first_page_header_footer = True
        add_page_number_footer(sec)

    style = doc.styles['Normal']
    style.font.name = 'Times New Roman'
    style.font.size = Pt(12)

    def add_centered(text, size=12, bold=False, italic=False, color=None, space_after=6):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(space_after)
        p.paragraph_format.space_before = Pt(0)
        r = p.add_run(text)
        r.font.name = 'Times New Roman'
        r.font.size = Pt(size)
        r.bold = bold
        r.italic = italic
        if color:
            r.font.color.rgb = color
        return p

    # --- TITLE PAGE ---
    add_centered(REPORT_META["university"], size=15, bold=True, space_after=2)
    add_centered(REPORT_META["location"], size=12, bold=True, space_after=12)
    add_centered("[Insert VTU Logo Here]", size=10, italic=True, color=RGBColor(100, 116, 139), space_after=14)
    add_centered(REPORT_META["course"], size=14, bold=True, space_after=8)
    add_centered(f'“{REPORT_META["title"]}”', size=16, bold=True, color=RGBColor(8, 145, 178), space_after=14)
    add_centered(REPORT_META["degree_stmt"], size=11, italic=True, space_after=16)

    add_centered("Submitted By:", size=12, bold=True, space_after=4)
    for st_i, st_name in enumerate(REPORT_META["students"]):
        add_centered(st_name, size=12, bold=True, space_after=14 if st_i == len(REPORT_META["students"]) - 1 else 2)

    add_centered("Under the Guidance of:", size=12, bold=True, space_after=2)
    add_centered(REPORT_META["guide_title"], size=11, space_after=2)
    add_centered(REPORT_META["guide_name"], size=12, bold=True, space_after=2)
    add_centered(REPORT_META["guide_dept"], size=11, space_after=14)

    add_centered("[Insert DSI / DSATM Logo Here]", size=10, italic=True, color=RGBColor(100, 116, 139), space_after=14)

    add_centered(REPORT_META["dept"], size=12, bold=True, space_after=2)
    add_centered(REPORT_META["college"], size=12, bold=True, space_after=2)
    add_centered(REPORT_META["address"], size=10, space_after=2)
    add_centered(REPORT_META["affiliation"], size=9.5, italic=True, space_after=6)
    add_centered(REPORT_META["year"], size=12, bold=True, space_after=0)

    doc.add_page_break()

    # --- CONTENTS PAGE ---
    add_centered("CONTENTS", size=14, bold=True, space_after=14)
    toc_table = doc.add_table(rows=1, cols=2)
    toc_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    toc_table.style = 'Table Grid'
    hdr = toc_table.rows[0].cells
    hdr[0].text = "Topics"
    hdr[1].text = "Page Number"
    for cell in hdr:
        set_cell_shading(cell, "0F172A")
        for p in cell.paragraphs:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if cell == hdr[1] else WD_ALIGN_PARAGRAPH.LEFT
            for r in p.runs:
                r.bold = True
                r.font.name = 'Times New Roman'
                r.font.size = Pt(12)
                r.font.color.rgb = RGBColor(255, 255, 255)

    for topic, pg_str in page_map.items():
        row = toc_table.add_row().cells
        row[0].text = topic
        row[1].text = pg_str
        row[0].width = Inches(4.8)
        row[1].width = Inches(1.4)
        for idx, cell in enumerate(row):
            for p in cell.paragraphs:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER if idx == 1 else WD_ALIGN_PARAGRAPH.LEFT
                for r in p.runs:
                    r.font.name = 'Times New Roman'
                    r.font.size = Pt(12)

    doc.add_page_break()

    # --- CHAPTERS 1 to 5 ---
    for idx, (sec_title, sec_data) in enumerate(SECTIONS.items()):
        if idx > 0:
            doc.add_page_break()

        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(0)
        h.paragraph_format.space_after = Pt(12)
        h.paragraph_format.line_spacing = 1.5
        hr = h.add_run(sec_title)
        hr.font.name = 'Times New Roman'
        hr.font.size = Pt(16)
        hr.bold = True
        hr.font.color.rgb = RGBColor(15, 23, 42)

        for blk in sec_data["blocks"]:
            btype = blk["type"]
            if btype == "h2":
                p = doc.add_paragraph()
                p.paragraph_format.space_before = Pt(12)
                p.paragraph_format.space_after = Pt(6)
                p.paragraph_format.line_spacing = 1.5
                r = p.add_run(blk["text"])
                r.font.name = 'Times New Roman'
                r.font.size = Pt(14)
                r.bold = True
                r.font.color.rgb = RGBColor(8, 145, 178)
            elif btype == "p":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                p.paragraph_format.line_spacing = 1.5
                p.paragraph_format.space_after = Pt(8)
                r = p.add_run(blk["text"])
                r.font.name = 'Times New Roman'
                r.font.size = Pt(12)
            elif btype == "bullets":
                for b_text in blk["items"]:
                    p = doc.add_paragraph(style='List Bullet')
                    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                    p.paragraph_format.line_spacing = 1.5
                    p.paragraph_format.space_after = Pt(6)
                    if ":" in b_text:
                        prefix, rest = b_text.split(":", 1)
                        r1 = p.add_run(prefix + ":")
                        r1.bold = True
                        r1.font.name = 'Times New Roman'
                        r1.font.size = Pt(12)
                        r2 = p.add_run(rest)
                        r2.font.name = 'Times New Roman'
                        r2.font.size = Pt(12)
                    else:
                        r = p.add_run(b_text)
                        r.font.name = 'Times New Roman'
                        r.font.size = Pt(12)
            elif btype == "table":
                cap = doc.add_paragraph()
                cap.paragraph_format.space_before = Pt(8)
                cap.paragraph_format.space_after = Pt(4)
                cr = cap.add_run(blk["caption"])
                cr.bold = True
                cr.font.name = 'Times New Roman'
                cr.font.size = Pt(11)

                t = doc.add_table(rows=1, cols=len(blk["headers"]))
                t.style = 'Table Grid'
                t.alignment = WD_TABLE_ALIGNMENT.CENTER
                for c_i, h_text in enumerate(blk["headers"]):
                    cell = t.rows[0].cells[c_i]
                    cell.text = h_text
                    set_cell_shading(cell, "0F172A")
                    for p in cell.paragraphs:
                        for r in p.runs:
                            r.bold = True
                            r.font.name = 'Times New Roman'
                            r.font.size = Pt(10.5)
                            r.font.color.rgb = RGBColor(255, 255, 255)

                for r_i, row_vals in enumerate(blk["rows"]):
                    row_cells = t.add_row().cells
                    for c_i, val in enumerate(row_vals):
                        row_cells[c_i].text = val
                        if r_i % 2 == 1:
                            set_cell_shading(row_cells[c_i], "F8FAFC")
                        for p in row_cells[c_i].paragraphs:
                            for r in p.runs:
                                r.font.name = 'Times New Roman'
                                r.font.size = Pt(10)
            elif btype == "code":
                cap = doc.add_paragraph()
                cap.paragraph_format.space_before = Pt(8)
                cap.paragraph_format.space_after = Pt(4)
                cr = cap.add_run(blk["caption"])
                cr.bold = True
                cr.font.name = 'Times New Roman'
                cr.font.size = Pt(11)

                box = doc.add_table(rows=1, cols=1)
                box.style = 'Table Grid'
                cell = box.rows[0].cells[0]
                set_cell_shading(cell, "F1F5F9")
                p = cell.paragraphs[0]
                r = p.add_run(blk["text"])
                r.font.name = 'Courier New'
                r.font.size = Pt(8.5)
            elif btype == "image":
                img_path = os.path.join(SCREENSHOTS_DIR, blk["file"])
                if os.path.exists(img_path):
                    p_img = doc.add_paragraph()
                    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    p_img.paragraph_format.space_before = Pt(8)
                    p_img.paragraph_format.space_after = Pt(2)
                    p_img.add_run().add_picture(img_path, width=Inches(6.0))

                    cap = doc.add_paragraph()
                    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    cap.paragraph_format.space_before = Pt(2)
                    cap.paragraph_format.space_after = Pt(10)
                    cr = cap.add_run(blk["caption"])
                    cr.bold = True
                    cr.italic = True
                    cr.font.name = 'Times New Roman'
                    cr.font.size = Pt(10.5)

    doc.save(DOCX_PATH)
    print(f"✓ Word report generated: {DOCX_PATH}")


# =============================================================================
# 2. PDF GENERATOR (Two-Pass for Exact TOC Page Numbers)
# =============================================================================
class ReportCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_decorations(self, page_count):
        if self._pageNumber == 1:
            return
        w, h = A4
        self.saveState()
        self.setFont("Times-Roman", 9)
        self.setFillColor(colors.HexColor("#475569"))
        self.drawString(54, h - 38, "DevOps Mini Project (MMC335) — BuildVault")
        self.drawRightString(w - 54, h - 38, "Dept. of MCA, DSATM")
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.6)
        self.line(54, h - 44, w - 54, h - 44)
        self.line(54, 46, w - 54, 46)
        self.drawString(54, 32, "Visvesvaraya Technological University, Belagavi")
        self.drawRightString(w - 54, 32, f"Page {self._pageNumber} of {page_count}")
        self.restoreState()


class TrackingDocTemplate(SimpleDocTemplate):
    def __init__(self, *args, section_tracker=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.section_tracker = section_tracker if section_tracker is not None else {}

    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph):
            text = flowable.getPlainText()
            if flowable.style.name == 'ChapterH1' and text in SECTIONS:
                if text not in self.section_tracker:
                    self.section_tracker[text] = [self.page, self.page]
                else:
                    self.section_tracker[text][1] = self.page
            elif self.section_tracker:
                last_key = list(self.section_tracker.keys())[-1]
                self.section_tracker[last_key][1] = self.page


def build_pdf_pass(toc_pages=None):
    tracker = {}
    doc = TrackingDocTemplate(
        PDF_PATH,
        pagesize=A4,
        leftMargin=54,
        rightMargin=54,
        topMargin=58,
        bottomMargin=58,
        section_tracker=tracker,
    )

    PRIMARY = colors.HexColor("#0F172A")
    CYAN = colors.HexColor("#0891B2")
    MUTED = colors.HexColor("#475569")
    BORDER = colors.HexColor("#CBD5E1")

    s_uni = ParagraphStyle('Uni', fontName='Times-Bold', fontSize=15, leading=20, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=2)
    s_loc = ParagraphStyle('Loc', fontName='Times-Bold', fontSize=12, leading=16, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=14)
    s_course = ParagraphStyle('Course', fontName='Times-Bold', fontSize=13.5, leading=18, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=8)
    s_title = ParagraphStyle('ProjTitle', fontName='Times-Bold', fontSize=16, leading=21, alignment=TA_CENTER, textColor=CYAN, spaceAfter=14)
    s_center = ParagraphStyle('CenterText', fontName='Times-Roman', fontSize=11, leading=15, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=3)
    s_center_b = ParagraphStyle('CenterBold', fontName='Times-Bold', fontSize=11.5, leading=15, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=3)
    s_center_i = ParagraphStyle('CenterItalic', fontName='Times-Italic', fontSize=10.5, leading=14, alignment=TA_CENTER, textColor=MUTED, spaceAfter=12)

    s_h1 = ParagraphStyle('ChapterH1', fontName='Times-Bold', fontSize=16, leading=24, textColor=PRIMARY, spaceBefore=4, spaceAfter=8)
    s_h2 = ParagraphStyle('ChapterH2', fontName='Times-Bold', fontSize=14, leading=21, textColor=CYAN, spaceBefore=12, spaceAfter=6, keepWithNext=True)
    s_body = ParagraphStyle('Body', fontName='Times-Roman', fontSize=12, leading=18, alignment=TA_JUSTIFY, textColor=colors.HexColor("#1E293B"), spaceAfter=8)
    s_bullet = ParagraphStyle('Bullet', fontName='Times-Roman', fontSize=12, leading=18, alignment=TA_JUSTIFY, leftIndent=16, textColor=colors.HexColor("#1E293B"), spaceAfter=6)
    s_cap = ParagraphStyle('Cap', fontName='Times-Bold', fontSize=10, leading=14, textColor=PRIMARY, spaceBefore=8, spaceAfter=4, keepWithNext=True)
    s_th = ParagraphStyle('TH', fontName='Times-Bold', fontSize=9.5, leading=12, textColor=colors.white)
    s_td = ParagraphStyle('TD', fontName='Times-Roman', fontSize=9, leading=12.5, textColor=colors.HexColor("#1E293B"))
    s_code = ParagraphStyle('Code', fontName='Courier', fontSize=7.6, leading=10.5, textColor=PRIMARY)

    story = []

    # --- PAGE 1: TITLE PAGE ---
    story.append(Spacer(1, 14))
    story.append(Paragraph(REPORT_META["university"], s_uni))
    story.append(Paragraph(REPORT_META["location"], s_loc))
    story.append(Spacer(1, 20))
    story.append(Paragraph(REPORT_META["course"], s_course))
    story.append(Paragraph(f'“{REPORT_META["title"]}”', s_title))
    story.append(Paragraph(REPORT_META["degree_stmt"], s_center_i))
    story.append(Spacer(1, 16))

    story.append(Paragraph("Submitted By:", s_center_b))
    for st_name in REPORT_META["students"]:
        story.append(Paragraph(st_name, s_center_b))
    story.append(Spacer(1, 14))

    story.append(Paragraph("Under the Guidance of:", s_center_b))
    story.append(Paragraph(REPORT_META["guide_title"], s_center))
    story.append(Paragraph(REPORT_META["guide_name"], s_center_b))
    story.append(Paragraph(REPORT_META["guide_dept"], s_center))
    story.append(Spacer(1, 28))

    story.append(Paragraph(REPORT_META["dept"], s_center_b))
    story.append(Paragraph(REPORT_META["college"], s_center_b))
    story.append(Paragraph(REPORT_META["address"], s_center))
    story.append(Paragraph(REPORT_META["affiliation"], s_center_i))
    story.append(Paragraph(REPORT_META["year"], s_center_b))
    story.append(PageBreak())

    # --- PAGE 2: CONTENTS ---
    story.append(Paragraph("CONTENTS", ParagraphStyle('TOCHead', fontName='Times-Bold', fontSize=15, alignment=TA_CENTER, textColor=PRIMARY, spaceAfter=16)))

    if toc_pages is None:
        toc_pages = {k: "—" for k in SECTIONS.keys()}

    toc_rows = [[Paragraph("Topics", s_th), Paragraph("Page Number", ParagraphStyle('THC', parent=s_th, alignment=TA_CENTER))]]
    for topic in SECTIONS.keys():
        toc_rows.append([
            Paragraph(topic, ParagraphStyle('TOCT', fontName='Times-Roman', fontSize=11.5, leading=16)),
            Paragraph(toc_pages.get(topic, "—"), ParagraphStyle('TOCP', fontName='Times-Roman', fontSize=11.5, leading=16, alignment=TA_CENTER)),
        ])

    toc_tbl = Table(toc_rows, colWidths=[375, 110])
    toc_tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('BOX', (0, 0), (-1, -1), 1, BORDER),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    story.append(toc_tbl)
    story.append(PageBreak())

    # --- CHAPTERS 1 to 5 ---
    for idx, (sec_title, sec_data) in enumerate(SECTIONS.items()):
        if idx > 0:
            story.append(PageBreak())

        story.append(Paragraph(sec_title, s_h1))
        story.append(HRFlowable(width="100%", thickness=1.2, color=CYAN, spaceBefore=0, spaceAfter=10))

        for blk in sec_data["blocks"]:
            btype = blk["type"]
            if btype == "h2":
                story.append(Paragraph(blk["text"], s_h2))
            elif btype == "p":
                story.append(Paragraph(blk["text"], s_body))
            elif btype == "bullets":
                for b_text in blk["items"]:
                    if ":" in b_text:
                        prefix, rest = b_text.split(":", 1)
                        formatted = f"• <b>{prefix}:</b>{rest}"
                    else:
                        formatted = f"• {b_text}"
                    story.append(Paragraph(formatted, s_bullet))
            elif btype == "table":
                story.append(Paragraph(blk["caption"], s_cap))
                rows = [[Paragraph(h, s_th) for h in blk["headers"]]]
                for r_vals in blk["rows"]:
                    rows.append([Paragraph(v, s_td) for v in r_vals])

                num_cols = len(blk["headers"])
                if num_cols == 3:
                    col_w = [125, 165, 195]
                else:
                    col_w = [205, 280]

                t = Table(rows, colWidths=col_w, repeatRows=1)
                t.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                    ('BOX', (0, 0), (-1, -1), 0.8, BORDER),
                    ('INNERGRID', (0, 0), (-1, -1), 0.5, BORDER),
                    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                    ('TOPPADDING', (0, 0), (-1, -1), 5),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
                    ('LEFTPADDING', (0, 0), (-1, -1), 6),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
                ]))
                story.append(t)
                story.append(Spacer(1, 6))
            elif btype == "code":
                story.append(Paragraph(blk["caption"], s_cap))
                code_html = blk["text"].replace("\n", "<br/>").replace(" ", "&nbsp;")
                c_tbl = Table([[Paragraph(code_html, s_code)]], colWidths=[485])
                c_tbl.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F1F5F9")),
                    ('BOX', (0, 0), (-1, -1), 0.8, BORDER),
                    ('TOPPADDING', (0, 0), (-1, -1), 8),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
                    ('LEFTPADDING', (0, 0), (-1, -1), 8),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 8),
                ]))
                story.append(c_tbl)
                story.append(Spacer(1, 6))
            elif btype == "image":
                img_path = os.path.join(SCREENSHOTS_DIR, blk["file"])
                if os.path.exists(img_path):
                    with PILImage.open(img_path) as im:
                        iw, ih = im.size
                    max_w = 465.0
                    aspect = ih / float(iw)
                    draw_h = max_w * aspect
                    if draw_h > 265.0:
                        draw_h = 265.0
                        max_w = draw_h / aspect
                    img_flow = RLImage(img_path, width=max_w, height=draw_h)
                    img_box = Table([[img_flow]], colWidths=[max_w + 8])
                    img_box.setStyle(TableStyle([
                        ('BOX', (0, 0), (-1, -1), 0.8, BORDER),
                        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#0F172A")),
                        ('TOPPADDING', (0, 0), (-1, -1), 4),
                        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                        ('LEFTPADDING', (0, 0), (-1, -1), 4),
                        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
                        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ]))
                    story.append(Spacer(1, 6))
                    story.append(img_box)
                    story.append(Paragraph(blk["caption"], ParagraphStyle('ImgCap', fontName='Times-BoldItalic', fontSize=10, leading=14, alignment=TA_CENTER, textColor=PRIMARY, spaceBefore=4, spaceAfter=10)))

    doc.build(story, canvasmaker=ReportCanvas)
    return tracker


def main():
    tracker = build_pdf_pass(toc_pages=None)
    page_map = {}
    for sec_title, (start_p, end_p) in tracker.items():
        page_map[sec_title] = f"{start_p}" if start_p == end_p else f"{start_p}-{end_p}"

    build_pdf_pass(toc_pages=page_map)
    print(f"✓ PDF report generated:  {PDF_PATH}")
    print("  Page mapping:", page_map)

    build_docx(page_map)


if __name__ == "__main__":
    main()
