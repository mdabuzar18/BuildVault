import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Package, Download, CheckCircle2, ShieldCheck,
  ShieldAlert, GitCommit, GitBranch, Rocket, FileCode2,
  Clock, ArrowLeft, RefreshCw, AlertTriangle, FileText,
  Play, ExternalLink, HardDrive, Terminal
} from 'lucide-react';
import { api } from '../services/api';
import { ArtifactDetail, VerificationRecord } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { HashDisplay } from '../components/common/HashDisplay';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ProvenanceGraph } from '../components/common/ProvenanceGraph';
import { Modal } from '../components/common/Modal';

export const ArtifactDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [artifact, setArtifact] = useState<ArtifactDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [lastVerificationResult, setLastVerificationResult] = useState<VerificationRecord | null>(null);

  // Promote Modal
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [targetEnv, setTargetEnv] = useState<'staging' | 'production'>('staging');
  const [eligibility, setEligibility] = useState<any>(null);
  const [checkingPolicy, setCheckingPolicy] = useState(false);
  const [promoteNotes, setPromoteNotes] = useState('');
  const [promoting, setPromoting] = useState(false);
  const [promoteError, setPromoteError] = useState<string | null>(null);

  const fetchDetail = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await api.getArtifact(id);
      setArtifact(data);
      if (data.release_stage === 'development') setTargetEnv('staging');
      else if (data.release_stage === 'staging') setTargetEnv('production');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handleVerifyStored = async () => {
    if (!artifact) return;
    setVerifying(true);
    try {
      const res = await api.verifyStoredArtifact(artifact.id);
      setLastVerificationResult(res);
      fetchDetail();
    } catch (err: any) {
      alert(`Verification error: ${err.message}`);
    } finally {
      setVerifying(false);
    }
  };

  const openPromoteModal = async (env: 'staging' | 'production') => {
    if (!artifact) return;
    setTargetEnv(env);
    setPromoteModalOpen(true);
    setCheckingPolicy(true);
    setPromoteError(null);
    try {
      const el = await api.checkPromotionEligibility(artifact.id, env);
      setEligibility(el);
    } catch (err: any) {
      setPromoteError(err.message);
    } finally {
      setCheckingPolicy(false);
    }
  };

  const handleExecutePromotion = async () => {
    if (!artifact) return;
    setPromoting(true);
    setPromoteError(null);
    try {
      await api.promoteArtifact(artifact.id, targetEnv, promoteNotes);
      setPromoteModalOpen(false);
      fetchDetail();
    } catch (err: any) {
      setPromoteError(err.message || 'Promotion blocked by release policy');
    } finally {
      setPromoting(false);
    }
  };

  const handleTriggerScan = async () => {
    if (!artifact) return;
    try {
      await api.scanArtifact(artifact.id);
      fetchDetail();
      alert('Security scan completed successfully!');
    } catch (err: any) {
      alert(`Scan error: ${err.message}`);
    }
  };

  const handleGenerateSbom = async () => {
    if (!artifact) return;
    try {
      await api.generateSbom(artifact.id);
      fetchDetail();
      alert('CycloneDX SBOM generated successfully!');
    } catch (err: any) {
      alert(`SBOM generation error: ${err.message}`);
    }
  };

  if (loading) return <LoadingSpinner message="Inspecting artifact vault metadata..." />;
  if (!artifact) return <div className="text-rose-400">Artifact not found.</div>;

  const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  return (
    <div className="space-y-6">
      {/* Back button & Action Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <button
          onClick={() => navigate('/artifacts')}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Registry</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleVerifyStored}
            disabled={verifying}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 transition-colors"
          >
            <CheckCircle2 className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
            <span>{verifying ? 'Verifying Bitstream...' : 'Verify Physical Bitstream'}</span>
          </button>

          <a
            href={api.getDownloadUrl(artifact.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Binary</span>
          </a>

          {artifact.release_stage !== 'production' && (
            <button
              onClick={() => openPromoteModal(artifact.release_stage === 'development' ? 'staging' : 'production')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/30 transition-all"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Promote to {artifact.release_stage === 'development' ? 'Staging' : 'Production'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Metadata Banner */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-950/60 border border-cyan-800/40 flex items-center justify-center text-cyan-400 shrink-0">
              <Package className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold text-white tracking-tight">{artifact.name}</h1>
                <span className="text-sm font-mono font-bold text-cyan-400">v{artifact.version}</span>
                <StatusBadge status={artifact.verification_status} type="verification" />
                <StatusBadge status={artifact.release_stage} type="stage" />
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Filename: <span className="text-slate-200">{artifact.file_name}</span> • Size: {formatBytes(artifact.file_size)} • Type: {artifact.file_type.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-800 space-y-1">
            <span className="text-[10px] uppercase font-mono text-slate-400 tracking-wider block">
              Cryptographic SHA-256 Fingerprint
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-cyan-400 break-all select-all font-semibold">
                {artifact.sha256}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Supply Chain & Provenance DAG */}
      <ProvenanceGraph artifact={artifact} />

      {/* Two Column Layout: Provenance & Lifecycle / Verifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Build Provenance Card */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">Build Provenance & Supply Chain Origin</h2>
            </div>
            {artifact.provenance?.is_ci_verified ? (
              <span className="text-[10px] font-medium font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> CI Token Verified
              </span>
            ) : (
              <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                Manual Attestation
              </span>
            )}
          </div>

          {artifact.provenance ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Repository</span>
                <span className="font-mono text-slate-200 truncate max-w-xs">{artifact.provenance.repository_url || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Commit SHA</span>
                <span className="font-mono text-cyan-400">{artifact.provenance.commit_sha || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Branch & Tag</span>
                <span className="font-mono text-slate-200">
                  {artifact.provenance.branch} {artifact.provenance.tag && `(${artifact.provenance.tag})`}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">CI Workflow / Pipeline</span>
                <span className="font-mono text-slate-200">{artifact.provenance.ci_workflow}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Builder Identity</span>
                <span className="font-mono text-slate-200">{artifact.provenance.builder_identity}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Build Timestamp</span>
                <span className="text-slate-300">{new Date(artifact.provenance.build_timestamp).toLocaleString()}</span>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              No provenance metadata submitted for this artifact yet.
            </div>
          )}
        </div>

        {/* Verification History */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">SHA-256 Verification Audit History</h2>
            </div>
            <button
              onClick={() => navigate('/integrity')}
              className="text-xs text-cyan-400 hover:underline"
            >
              Tamper Simulator
            </button>
          </div>

          <div className="divide-y divide-slate-800 max-h-64 overflow-y-auto">
            {artifact.verifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No verification events logged.</p>
            ) : (
              artifact.verifications.map((v) => (
                <div key={v.id} className="py-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={v.status} type="verification" />
                      <span className="text-[11px] text-slate-400">
                        Validator: <span className="font-mono text-slate-300">{v.verified_by}</span>
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {new Date(v.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 pl-1">{v.notes}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SBOM & Security Scans Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SBOM Card */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Software Bill of Materials (SBOM)</h2>
            </div>
            {artifact.sboms.length > 0 ? (
              <a
                href={api.getSbomDownloadUrl(artifact.id)}
                className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CycloneDX JSON</span>
              </a>
            ) : (
              <button
                onClick={handleGenerateSbom}
                className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
              >
                Generate SBOM
              </button>
            )}
          </div>

          {artifact.sboms.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Format & Spec</span>
                <span className="font-mono text-slate-200">CycloneDX v{artifact.sboms[0].version}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Identified Components</span>
                <span className="font-semibold text-cyan-400">{artifact.sboms[0].component_count} packages cataloged</span>
              </div>
              <button
                onClick={() => navigate('/sbom')}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-400 text-xs font-medium border border-slate-800"
              >
                Inspect Components in SBOM Explorer →
              </button>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              No SBOM generated yet for this artifact. Click Generate SBOM to discover components.
            </div>
          )}
        </div>

        {/* Security Scan Card */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-white">Security Vulnerability Analysis</h2>
            </div>
            <button
              onClick={handleTriggerScan}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Run Scan</span>
            </button>
          </div>

          {artifact.scans.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-sm font-bold text-rose-400">{artifact.scans[0].critical_count}</span>
                  <span className="text-[10px] text-slate-500 block uppercase">Critical</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-sm font-bold text-orange-400">{artifact.scans[0].high_count}</span>
                  <span className="text-[10px] text-slate-500 block uppercase">High</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-sm font-bold text-amber-400">{artifact.scans[0].medium_count}</span>
                  <span className="text-[10px] text-slate-500 block uppercase">Medium</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-sm font-bold text-blue-400">{artifact.scans[0].low_count}</span>
                  <span className="text-[10px] text-slate-500 block uppercase">Low</span>
                </div>
              </div>
              <button
                onClick={() => navigate('/security')}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-400 text-xs font-medium border border-slate-800"
              >
                Inspect CVE Findings in Security Center →
              </button>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              No security scans executed yet. Click Run Scan to evaluate vulnerabilities.
            </div>
          )}
        </div>
      </div>

      {/* Promotion Modal with Policy Check */}
      <Modal
        isOpen={promoteModalOpen}
        onClose={() => setPromoteModalOpen(false)}
        title={`Promote Artifact to ${targetEnv.toUpperCase()}`}
        subtitle={`Validates release policies for '${artifact.name} v${artifact.version}'.`}
      >
        <div className="space-y-4 text-xs">
          {checkingPolicy ? (
            <LoadingSpinner message="Evaluating release gate policies against backend..." />
          ) : eligibility ? (
            <div className="space-y-3">
              <div
                className={`p-3 rounded-lg border flex items-center justify-between ${
                  eligibility.eligible
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  {eligibility.eligible ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                  )}
                  <div>
                    <span className="font-bold">
                      {eligibility.eligible ? 'Eligible for Promotion' : 'Promotion Gate Blocked'}
                    </span>
                    <p className="text-[11px] opacity-80">
                      Policy: {eligibility.policy_name}
                    </p>
                  </div>
                </div>
              </div>

              {/* Policy Checks Breakdown */}
              <div className="bg-slate-900 rounded-lg p-3 border border-slate-800 space-y-2">
                <span className="font-semibold text-slate-300 block">Policy Checklist:</span>
                {eligibility.checks?.map((chk: any) => (
                  <div key={chk.name} className="flex items-start justify-between py-1 border-b border-slate-800/60 last:border-0">
                    <div>
                      <span className="font-medium text-slate-200">{chk.name}</span>
                      <p className="text-[10px] text-slate-400">{chk.details}</p>
                    </div>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                        chk.passed
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {chk.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>
                ))}
              </div>

              {eligibility.reasons?.length > 0 && (
                <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800/40 text-rose-300 space-y-1">
                  <span className="font-semibold">Blocking Reasons:</span>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5">
                    {eligibility.reasons.map((r: string, idx: number) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {promoteError && (
                <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-400">
                  {promoteError}
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Release / Promotion Notes</label>
                <textarea
                  value={promoteNotes}
                  onChange={(e) => setPromoteNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Approved for staging integration tests"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setPromoteModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!eligibility.eligible || promoting}
                  onClick={handleExecutePromotion}
                  className="px-5 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition-all"
                >
                  {promoting ? 'Promoting...' : `Confirm Promotion to ${targetEnv.toUpperCase()}`}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
};
