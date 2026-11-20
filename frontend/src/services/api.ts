import {
  User, Project, Artifact, ArtifactDetail, Build,
  VerificationRecord, SbomDetail, SbomSummary,
  SecurityScanSummary, SecurityFinding, ReleaseSummary,
  ReleasePolicy, ReleasePromotion, AuditLog, CiToken,
  StorageOverview, DashboardStats
} from '../types';

const BASE_URL = '/api';

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('bv_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers,
  };

  // If body is FormData, delete Content-Type so browser sets boundary
  if (options.body instanceof FormData) {
    delete (headers as any)['Content-Type'];
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !endpoint.includes('/auth/login')) {
    localStorage.removeItem('bv_token');
    localStorage.removeItem('bv_user');
    window.location.href = '/login';
    throw new Error('Session expired. Please log in again.');
  }

  if (!response.ok) {
    let errorDetail = 'An error occurred';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || JSON.stringify(errJson);
      if (typeof errorDetail === 'object') {
        errorDetail = (errorDetail as any).message || JSON.stringify(errorDetail);
      }
    } catch {
      errorDetail = response.statusText;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Auth
  async login(username: string, password: string):Promise<{ access_token: string; user: User }> {
    const data = await request<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    localStorage.setItem('bv_token', data.access_token);
    localStorage.setItem('bv_user', JSON.stringify(data.user));
    return data;
  },

  logout() {
    localStorage.removeItem('bv_token');
    localStorage.removeItem('bv_user');
    window.location.href = '/login';
  },

  getCurrentUser(): User | null {
    const u = localStorage.getItem('bv_user');
    return u ? JSON.parse(u) : null;
  },

  async getMe(): Promise<User> {
    return request<User>('/auth/me');
  },

  async listUsers(): Promise<User[]> {
    return request<User[]>('/auth/users');
  },

  // Dashboard
  async getDashboardStats(): Promise<DashboardStats> {
    return request<DashboardStats>('/dashboard/stats');
  },

  // Projects
  async getProjects(): Promise<Project[]> {
    return request<Project[]>('/projects');
  },

  async getProject(id: string): Promise<Project> {
    return request<Project>(`/projects/${id}`);
  },

  async createProject(data: Partial<Project>): Promise<Project> {
    return request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateProject(id: string, data: Partial<Project>): Promise<Project> {
    return request<Project>(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteProject(id: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/projects/${id}`, {
      method: 'DELETE',
    });
  },

  // CI Tokens
  async listCiTokens(projectId: string): Promise<CiToken[]> {
    return request<CiToken[]>(`/projects/${projectId}/ci-tokens`);
  },

  async createCiToken(projectId: string, name: string): Promise<{ id: string; token: string; name: string }> {
    return request<{ id: string; token: string; name: string }>(`/projects/${projectId}/ci-tokens`, {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, name }),
    });
  },

  async revokeCiToken(projectId: string, tokenId: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/projects/${projectId}/ci-tokens/${tokenId}`, {
      method: 'DELETE',
    });
  },

  // Artifacts
  async getArtifacts(params?: {
    project_id?: string;
    verification_status?: string;
    release_stage?: string;
    file_type?: string;
    search?: string;
  }): Promise<Artifact[]> {
    const query = new URLSearchParams();
    if (params?.project_id) query.append('project_id', params.project_id);
    if (params?.verification_status) query.append('verification_status', params.verification_status);
    if (params?.release_stage) query.append('release_stage', params.release_stage);
    if (params?.file_type) query.append('file_type', params.file_type);
    if (params?.search) query.append('search', params.search);

    const qs = query.toString();
    return request<Artifact[]>(`/artifacts${qs ? `?${qs}` : ''}`);
  },

  async getArtifact(id: string): Promise<ArtifactDetail> {
    return request<ArtifactDetail>(`/artifacts/${id}`);
  },

  async uploadArtifact(formData: FormData): Promise<Artifact> {
    return request<Artifact>('/artifacts/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async deleteArtifact(id: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/artifacts/${id}`, {
      method: 'DELETE',
    });
  },

  async toggleArchiveArtifact(id: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/artifacts/${id}/archive`, {
      method: 'POST',
    });
  },

  getDownloadUrl(id: string): string {
    return `${BASE_URL}/artifacts/${id}/download`;
  },

  // Integrity & Tamper Testing
  async verifyStoredArtifact(id: string): Promise<VerificationRecord> {
    return request<VerificationRecord>(`/integrity/artifacts/${id}/verify`, {
      method: 'POST',
    });
  },

  async verifyCandidateTamper(id: string, file: File): Promise<VerificationRecord> {
    const formData = new FormData();
    formData.append('file', file);
    return request<VerificationRecord>(`/integrity/artifacts/${id}/verify-candidate`, {
      method: 'POST',
      body: formData,
    });
  },

  async simulateTamperAttack(id: string): Promise<VerificationRecord> {
    return request<VerificationRecord>(`/integrity/artifacts/${id}/simulate-tamper`, {
      method: 'POST',
    });
  },

  async getVerificationHistory(id: string): Promise<VerificationRecord[]> {
    return request<VerificationRecord[]>(`/integrity/artifacts/${id}/verification-history`);
  },

  async getIntegrityOverview(): Promise<any> {
    return request<any>('/integrity/overview');
  },

  // Builds
  async getBuilds(projectId?: string): Promise<Build[]> {
    const qs = projectId ? `?project_id=${projectId}` : '';
    return request<Build[]>(`/builds${qs}`);
  },

  async getBuild(id: string): Promise<any> {
    return request<any>(`/builds/${id}`);
  },

  // SBOM
  async getArtifactSbom(id: string): Promise<SbomDetail> {
    return request<SbomDetail>(`/sbom/artifacts/${id}`);
  },

  async generateSbom(id: string): Promise<SbomDetail> {
    return request<SbomDetail>(`/sbom/artifacts/${id}/generate`, {
      method: 'POST',
    });
  },

  async listSboms(): Promise<SbomSummary[]> {
    return request<SbomSummary[]>('/sbom');
  },

  getSbomDownloadUrl(id: string): string {
    return `${BASE_URL}/sbom/artifacts/${id}/download`;
  },

  async compareSboms(baseId: string, targetId: string): Promise<any> {
    return request<any>(`/sbom/compare?base_artifact_id=${baseId}&target_artifact_id=${targetId}`);
  },

  // Security
  async scanArtifact(id: string): Promise<any> {
    return request<any>(`/security/artifacts/${id}/scan`, {
      method: 'POST',
    });
  },

  async getSecurityDashboard(): Promise<any> {
    return request<any>('/security/dashboard');
  },

  async getSecurityFindings(params?: { severity?: string; artifact_id?: string; search?: string }): Promise<SecurityFinding[]> {
    const query = new URLSearchParams();
    if (params?.severity) query.append('severity', params.severity);
    if (params?.artifact_id) query.append('artifact_id', params.artifact_id);
    if (params?.search) query.append('search', params.search);
    const qs = query.toString();
    return request<SecurityFinding[]>(`/security/findings${qs ? `?${qs}` : ''}`);
  },

  async getSecurityScans(artifactId?: string): Promise<SecurityScanSummary[]> {
    const qs = artifactId ? `?artifact_id=${artifactId}` : '';
    return request<SecurityScanSummary[]>(`/security/scans${qs}`);
  },

  // Releases & Policies
  async getReleases(params?: { project_id?: string; environment?: string }): Promise<ReleaseSummary[]> {
    const query = new URLSearchParams();
    if (params?.project_id) query.append('project_id', params.project_id);
    if (params?.environment) query.append('environment', params.environment);
    const qs = query.toString();
    return request<ReleaseSummary[]>(`/releases${qs ? `?${qs}` : ''}`);
  },

  async checkPromotionEligibility(id: string, targetEnvironment: string): Promise<any> {
    return request<any>(`/releases/artifacts/${id}/eligibility?target_environment=${targetEnvironment}`);
  },

  async promoteArtifact(id: string, targetEnvironment: string, notes: string = '', force: boolean = false): Promise<any> {
    return request<any>(`/releases/artifacts/${id}/promote`, {
      method: 'POST',
      body: JSON.stringify({ target_environment: targetEnvironment, notes, force }),
    });
  },

  async getReleasePolicies(): Promise<ReleasePolicy[]> {
    return request<ReleasePolicy[]>('/releases/policies');
  },

  async updateReleasePolicy(id: string, data: Partial<ReleasePolicy>): Promise<ReleasePolicy> {
    return request<ReleasePolicy>(`/releases/policies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async getPromotions(): Promise<ReleasePromotion[]> {
    return request<ReleasePromotion[]>('/releases/promotions');
  },

  // Audit Logs
  async getAuditLogs(params?: { action?: string; resource?: string; search?: string }): Promise<AuditLog[]> {
    const query = new URLSearchParams();
    if (params?.action) query.append('action', params.action);
    if (params?.resource) query.append('resource', params.resource);
    if (params?.search) query.append('search', params.search);
    const qs = query.toString();
    return request<AuditLog[]>(`/audit${qs ? `?${qs}` : ''}`);
  },

  // Storage
  async getStorageOverview(): Promise<StorageOverview> {
    return request<StorageOverview>('/storage/overview');
  },

  async getStorageCleanupPreview(): Promise<any> {
    return request<any>('/storage/cleanup-preview', {
      method: 'POST',
    });
  },

  // Demo Reseed
  async reseedDemoData(): Promise<any> {
    return request<any>('/demo/seed?force=true', {
      method: 'POST',
    });
  },
};
