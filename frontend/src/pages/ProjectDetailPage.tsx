import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FolderGit2, GitBranch, ExternalLink, Package, GitCommit,
  Rocket, ShieldAlert, Key, Plus, Copy, Check, Trash2,
  CheckCircle2, Download, RefreshCw, AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { Project, Artifact, Build, ReleaseSummary, SecurityFinding, CiToken } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { StatusBadge } from '../components/common/StatusBadge';
import { HashDisplay } from '../components/common/HashDisplay';
import { Modal } from '../components/common/Modal';

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'artifacts' | 'builds' | 'releases' | 'security' | 'tokens'>('overview');
  const [loading, setLoading] = useState(true);

  // Tab Data
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [findings, setFindings] = useState<SecurityFinding[]>([]);
  const [tokens, setTokens] = useState<CiToken[]>([]);

  // Token Generation Modal
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [createdSecretToken, setCreatedSecretToken] = useState<string | null>(null);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const fetchProjectData = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const proj = await api.getProject(id);
      setProject(proj);

      const [arts, blds, rels, fnds, toks] = await Promise.all([
        api.getArtifacts({ project_id: proj.id }),
        api.getBuilds(proj.id),
        api.getReleases({ project_id: proj.id }),
        api.getSecurityFindings(),
        api.listCiTokens(proj.id),
      ]);

      setArtifacts(arts);
      setBuilds(blds);
      setReleases(rels);
      // Filter findings for this project's artifacts
      const artIds = new Set(arts.map(a => a.id));
      setFindings(fnds.filter(f => artIds.has(f.artifact_id)));
      setTokens(toks);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
  }, [id]);

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !tokenName) return;
    setTokenError(null);
    try {
      const res = await api.createCiToken(project.id, tokenName);
      setCreatedSecretToken(res.token);
      setTokenName('');
      api.listCiTokens(project.id).then(setTokens);
    } catch (err: any) {
      setTokenError(err.message || 'Failed to generate token');
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    if (!project) return;
    if (confirm('Revoke this CI Token? Any pipeline currently using it will fail to authenticate.')) {
      try {
        await api.revokeCiToken(project.id, tokenId);
        setTokens(tokens.filter(t => t.id !== tokenId));
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  if (loading) return <LoadingSpinner message="Loading project details..." />;
  if (!project) return <div className="text-rose-400">Project not found.</div>;

  return (
    <div className="space-y-6">
      {/* Project Banner Header */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-cyan-950/60 border border-cyan-800/40 flex items-center justify-center text-cyan-400">
              <FolderGit2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white tracking-tight">{project.name}</h1>
                <span className="text-xs font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
                  {project.slug}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">{project.description || 'No description provided.'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {project.repository_url && (
              <a
                href={project.repository_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-cyan-400 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{project.repository_url.replace('https://', '')}</span>
              </a>
            )}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 font-mono text-slate-300">
              <GitBranch className="w-3.5 h-3.5 text-slate-400" />
              <span>{project.default_branch}</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 mt-6 pt-4 border-t border-slate-800 overflow-x-auto text-xs font-medium">
          {[
            { id: 'overview', label: 'Overview', icon: FolderGit2 },
            { id: 'artifacts', label: `Artifacts (${artifacts.length})`, icon: Package },
            { id: 'builds', label: `Builds (${builds.length})`, icon: GitCommit },
            { id: 'releases', label: `Releases (${releases.length})`, icon: Rocket },
            { id: 'security', label: `Security (${findings.length})`, icon: ShieldAlert },
            { id: 'tokens', label: `CI Tokens (${tokens.length})`, icon: Key },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all ${
                  isActive
                    ? 'bg-cyan-500/10 text-cyan-400 font-semibold border border-cyan-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Contents */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Project Identity & Source</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Project ID</span>
                <span className="font-mono text-slate-300">{project.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Provider</span>
                <span className="capitalize text-slate-300">{project.repository_provider}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Default Branch</span>
                <span className="font-mono text-slate-300">{project.default_branch}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Created Date</span>
                <span className="text-slate-300">{new Date(project.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Active Production Release</h3>
            {releases.find(r => r.environment === 'production' && r.status === 'active') ? (
              (() => {
                const prod = releases.find(r => r.environment === 'production' && r.status === 'active')!;
                return (
                  <div className="bg-emerald-950/20 border border-emerald-800/40 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-emerald-400">v{prod.version}</span>
                      <StatusBadge status="production" type="stage" />
                    </div>
                    <p className="text-xs text-slate-300">{prod.release_notes || 'Production release active.'}</p>
                    <span className="text-[10px] text-slate-500 font-mono block">
                      Deployed: {new Date(prod.created_at).toLocaleString()}
                    </span>
                  </div>
                );
              })()
            ) : (
              <p className="text-xs text-slate-500 py-4">No active production release deployed yet.</p>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">CI Automation Status</h3>
            <p className="text-xs text-slate-400">
              {tokens.length > 0
                ? `${tokens.length} project-scoped CI credential(s) provisioned for GitHub Actions runner.`
                : 'No CI credentials provisioned yet. Generate a token to enable automated CI builds.'}
            </p>
            <button
              onClick={() => {
                setActiveTab('tokens');
                setTokenModalOpen(true);
              }}
              className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Manage CI Tokens</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'artifacts' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Artifacts ({artifacts.length})</h3>
          </div>
          {artifacts.length === 0 ? (
            <p className="text-xs text-slate-500 p-8 text-center">No artifacts uploaded for this project yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/60 text-slate-400 border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Artifact Name</th>
                    <th className="py-3 px-4 font-semibold">Version</th>
                    <th className="py-3 px-4 font-semibold">Format</th>
                    <th className="py-3 px-4 font-semibold">SHA-256 Fingerprint</th>
                    <th className="py-3 px-4 font-semibold">Verification</th>
                    <th className="py-3 px-4 font-semibold">Stage</th>
                    <th className="py-3 px-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {artifacts.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => navigate(`/artifacts/${a.id}`)}
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-200">{a.name}</td>
                      <td className="py-3 px-4 font-mono text-cyan-400">v{a.version}</td>
                      <td className="py-3 px-4 font-mono uppercase text-slate-400">{a.file_type}</td>
                      <td className="py-3 px-4">
                        <HashDisplay hash={a.sha256} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={a.verification_status} type="verification" />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={a.release_stage} type="stage" />
                      </td>
                      <td className="py-3 px-4">
                        <a
                          href={api.getDownloadUrl(a.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-cyan-400 inline-flex items-center gap-1"
                          title="Download binary"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'builds' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-sm font-semibold text-white">CI Build History</h3>
          </div>
          {builds.length === 0 ? (
            <p className="text-xs text-slate-500 p-8 text-center">No builds recorded for this project yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/60 text-slate-400 border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Build #</th>
                    <th className="py-3 px-4 font-semibold">Pipeline</th>
                    <th className="py-3 px-4 font-semibold">Commit SHA</th>
                    <th className="py-3 px-4 font-semibold">Branch</th>
                    <th className="py-3 px-4 font-semibold">Builder Identity</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {builds.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-slate-200">#{b.build_number}</td>
                      <td className="py-3 px-4 font-mono text-cyan-400">{b.pipeline_name}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{b.commit_sha ? b.commit_sha.substring(0, 8) : 'N/A'}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{b.branch}</td>
                      <td className="py-3 px-4 text-slate-300">{b.builder_identity}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status={b.status} type="build" />
                      </td>
                      <td className="py-3 px-4 text-slate-400">{new Date(b.started_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'releases' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-sm font-semibold text-white">Releases</h3>
          </div>
          {releases.length === 0 ? (
            <p className="text-xs text-slate-500 p-8 text-center">No releases recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {releases.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">v{r.version}</span>
                      <StatusBadge status={r.environment} type="stage" />
                      <span className="text-[10px] font-mono text-slate-500 uppercase">{r.status}</span>
                    </div>
                    <p className="text-slate-400">{r.release_notes}</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-500 font-mono">
                    Created by {r.created_by} • {new Date(r.created_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'security' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-sm font-semibold text-white">Vulnerability Findings ({findings.length})</h3>
          </div>
          {findings.length === 0 ? (
            <p className="text-xs text-slate-500 p-8 text-center">No vulnerabilities detected across this project's artifacts.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/60 text-slate-400 border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Severity</th>
                    <th className="py-3 px-4 font-semibold">Vulnerability</th>
                    <th className="py-3 px-4 font-semibold">Package</th>
                    <th className="py-3 px-4 font-semibold">Installed Version</th>
                    <th className="py-3 px-4 font-semibold">Fixed In</th>
                    <th className="py-3 px-4 font-semibold">Title</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {findings.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <StatusBadge status={f.severity} type="severity" />
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-cyan-400">{f.vulnerability_id}</td>
                      <td className="py-3 px-4 font-mono text-slate-300">{f.package_name}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{f.installed_version}</td>
                      <td className="py-3 px-4 font-mono text-emerald-400">{f.fixed_version}</td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={f.title}>{f.title}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'tokens' && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Project-Scoped CI Tokens</h3>
              <p className="text-xs text-slate-400">
                Authenticate automated builds from GitHub Actions self-hosted runners or local CI pipelines.
              </p>
            </div>
            <button
              onClick={() => {
                setCreatedSecretToken(null);
                setTokenModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition-all shadow-sm shadow-cyan-600/30"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Generate CI Token</span>
            </button>
          </div>

          {tokens.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-lg">
              No CI tokens created for this project yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-800 border border-border rounded-lg overflow-hidden">
              {tokens.map((tok) => (
                <div key={tok.id} className="p-4 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-cyan-400">
                      <Key className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-200">{tok.name}</span>
                        <span className="font-mono text-[11px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          {tok.token_prefix}...
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        Created: {new Date(tok.created_at).toLocaleDateString()}
                        {tok.last_used_at && ` • Last used: ${new Date(tok.last_used_at).toLocaleDateString()}`}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRevokeToken(tok.id)}
                    className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                    title="Revoke Token"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CI Token Generator Modal */}
      <Modal
        isOpen={tokenModalOpen}
        onClose={() => {
          setTokenModalOpen(false);
          setCreatedSecretToken(null);
        }}
        title="Generate Project CI Credential"
        subtitle={`Creates an authenticated token for project '${project.name}'.`}
      >
        {createdSecretToken ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Token Generated Successfully</p>
                <p className="text-[11px] text-slate-300 mt-1">
                  Copy this secret token now. It will <strong>never</strong> be displayed again!
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Raw CI Secret Token</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdSecretToken}
                  className="w-full bg-slate-950 border border-cyan-800 rounded-lg px-3 py-2 text-xs font-mono text-cyan-400 select-all"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdSecretToken);
                    setTokenCopied(true);
                    setTimeout(() => setTokenCopied(false), 2000);
                  }}
                  className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
                >
                  {tokenCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{tokenCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-900 rounded-lg text-xs text-slate-400 space-y-1">
              <span className="font-semibold text-slate-200">How to use in GitHub Actions:</span>
              <p className="font-mono text-[11px] text-cyan-400 bg-slate-950 p-2 rounded">
                export BUILDVAULT_CI_TOKEN="{createdSecretToken}"
              </p>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setTokenModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateToken} className="space-y-4">
            {tokenError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {tokenError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Token Description / Name</label>
              <input
                type="text"
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
                placeholder="e.g. github-actions-self-hosted"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setTokenModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
              >
                Generate Token
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
