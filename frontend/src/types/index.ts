export interface User {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'developer' | 'viewer';
  is_active: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  repository_url: string;
  repository_provider: string;
  default_branch: string;
  artifact_count: number;
  build_count: number;
  created_at: string;
  updated_at: string;
}

export interface Artifact {
  id: string;
  project_id: string;
  project_name?: string;
  name: string;
  version: string;
  file_name: string;
  file_type: string;
  file_size: number;
  sha256: string;
  verification_status: 'verified' | 'failed' | 'error' | 'pending';
  release_stage: 'development' | 'staging' | 'production';
  is_archived: boolean;
  build_id?: string;
  commit_sha?: string;
  branch?: string;
  ci_source: string;
  created_at: string;
  updated_at: string;
}

export interface ArtifactDetail extends Artifact {
  release_notes: string;
  metadata_json: string;
  provenance?: Provenance;
  verifications: VerificationRecord[];
  sboms: SbomSummary[];
  scans: SecurityScanSummary[];
  releases: ReleaseSummary[];
}

export interface Provenance {
  id: string;
  artifact_id: string;
  build_id?: string;
  repository_url: string;
  repository_name: string;
  commit_sha: string;
  branch: string;
  tag: string;
  build_number: string;
  ci_workflow: string;
  ci_provider: string;
  builder_identity: string;
  is_ci_verified: boolean;
  build_timestamp: string;
}

export interface VerificationRecord {
  id: string;
  artifact_id: string;
  original_sha256: string;
  calculated_sha256: string;
  status: 'verified' | 'failed' | 'error';
  verified_by: string;
  candidate_filename?: string;
  notes: string;
  created_at: string;
}

export interface SbomComponent {
  name: string;
  version: string;
  type: string;
  purl: string;
  licenses: string[];
}

export interface SbomSummary {
  id: string;
  format: string;
  version: string;
  component_count: number;
  created_at: string;
}

export interface SbomDetail extends SbomSummary {
  artifact_id: string;
  artifact_name?: string;
  components: SbomComponent[];
}

export interface SecurityFinding {
  id: string;
  scan_id: string;
  artifact_id: string;
  vulnerability_id: string;
  package_name: string;
  installed_version: string;
  fixed_version: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
  title: string;
  description: string;
  cvss_score: string;
  primary_url: string;
}

export interface SecurityScanSummary {
  id: string;
  artifact_id: string;
  artifact_name?: string;
  scanner_name: string;
  status: string;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  unknown_count: number;
  findings_count: number;
  scanned_at: string;
}

export interface SecurityScanDetail extends SecurityScanSummary {
  findings: SecurityFinding[];
}

export interface Build {
  id: string;
  project_id: string;
  project_name?: string;
  build_number: number;
  pipeline_name: string;
  ci_provider: string;
  commit_sha: string;
  branch: string;
  tag: string;
  builder_identity: string;
  status: 'success' | 'failed' | 'running';
  started_at: string;
  completed_at: string;
}

export interface ReleaseSummary {
  id: string;
  project_id?: string;
  project_name?: string;
  artifact_id?: string;
  artifact_name?: string;
  version: string;
  environment: 'development' | 'staging' | 'production';
  status: 'active' | 'superseded' | 'rolled_back';
  release_notes: string;
  created_by: string;
  created_at: string;
}

export interface ReleasePolicy {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  require_integrity_verified: boolean;
  require_provenance: boolean;
  require_sbom: boolean;
  max_critical_vulns: number;
  max_high_vulns: number;
  require_registered_project: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReleasePromotion {
  id: string;
  release_id: string;
  artifact_id: string;
  from_environment: string;
  to_environment: string;
  status: string;
  promoted_by: string;
  notes: string;
  promoted_at: string;
  policy_evaluation: any;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  resource: string;
  resource_id: string;
  status: string;
  details_json: string;
  ip_address: string;
  timestamp: string;
}

export interface CiToken {
  id: string;
  project_id: string;
  name: string;
  token_prefix: string;
  is_active: boolean;
  last_used_at?: string;
  created_at: string;
}

export interface StorageOverview {
  total_disk_bytes: number;
  free_disk_bytes: number;
  buildvault_storage_bytes: number;
  artifact_files_count: number;
  by_project: {
    project_id: string;
    project_name: string;
    size_bytes: number;
    artifact_count: number;
  }[];
  by_file_type: {
    file_type: string;
    count: number;
    size_bytes: number;
  }[];
  largest_artifacts: {
    id: string;
    name: string;
    version: string;
    project_name: string;
    file_name: string;
    file_size: number;
    file_type: string;
    sha256: string;
    uploaded_at: string;
  }[];
  archived_count: number;
}

export interface DashboardStats {
  total_projects: number;
  total_artifacts: number;
  verified_artifacts: number;
  integrity_failures: number;
  pending_releases: number;
  storage_usage_bytes: number;
  security_findings_total: number;
  uploads_over_time: { date: string; count: number }[];
  verification_trends: { name: string; value: number }[];
  security_severity_distribution: { severity: string; count: number; color: string }[];
  artifact_types: { type: string; count: number }[];
  recent_activity: {
    id: string;
    actor: string;
    action: string;
    resource: string;
    resource_id: string;
    status: string;
    timestamp: string;
  }[];
}
