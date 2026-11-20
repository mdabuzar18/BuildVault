import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Rocket, ShieldCheck, CheckCircle2, AlertTriangle,
  ArrowRight, Clock, Plus, Sliders, History, Package
} from 'lucide-react';
import { api } from '../services/api';
import { ReleaseSummary, ReleasePromotion, Artifact } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';

export const ReleasesPage: React.FC = () => {
  const navigate = useNavigate();
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [promotions, setPromotions] = useState<ReleasePromotion[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(true);

  // Promote Modal
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [selectedArtifactId, setSelectedArtifactId] = useState('');
  const [targetEnv, setTargetEnv] = useState<'staging' | 'production'>('staging');
  const [eligibility, setEligibility] = useState<any>(null);
  const [checkingPolicy, setCheckingPolicy] = useState(false);
  const [notes, setNotes] = useState('');
  const [promoting, setPromoting] = useState(false);
  const [promoteError, setPromoteError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rels, proms, arts] = await Promise.all([
        api.getReleases(),
        api.getPromotions(),
        api.getArtifacts(),
      ]);
      setReleases(rels);
      setPromotions(proms);
      setArtifacts(arts);
      if (arts.length > 0 && !selectedArtifactId) {
        setSelectedArtifactId(arts[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openPromoteModalFor = async (artId: string, env: 'staging' | 'production') => {
    setSelectedArtifactId(artId);
    setTargetEnv(env);
    setPromoteModalOpen(true);
    setCheckingPolicy(true);
    setPromoteError(null);
    try {
      const el = await api.checkPromotionEligibility(artId, env);
      setEligibility(el);
    } catch (err: any) {
      setPromoteError(err.message);
    } finally {
      setCheckingPolicy(false);
    }
  };

  const handleArtifactChange = async (artId: string) => {
    setSelectedArtifactId(artId);
    setCheckingPolicy(true);
    setPromoteError(null);
    try {
      const el = await api.checkPromotionEligibility(artId, targetEnv);
      setEligibility(el);
    } catch (err: any) {
      setPromoteError(err.message);
    } finally {
      setCheckingPolicy(false);
    }
  };

  const handleTargetEnvChange = async (env: 'staging' | 'production') => {
    setTargetEnv(env);
    if (!selectedArtifactId) return;
    setCheckingPolicy(true);
    setPromoteError(null);
    try {
      const el = await api.checkPromotionEligibility(selectedArtifactId, env);
      setEligibility(el);
    } catch (err: any) {
      setPromoteError(err.message);
    } finally {
      setCheckingPolicy(false);
    }
  };

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArtifactId) return;
    setPromoting(true);
    setPromoteError(null);
    try {
      await api.promoteArtifact(selectedArtifactId, targetEnv, notes);
      setPromoteModalOpen(false);
      fetchData();
    } catch (err: any) {
      setPromoteError(err.message || 'Promotion rejected by policy');
    } finally {
      setPromoting(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading release matrices & promotion status..." />;

  const prodReleases = releases.filter(r => r.environment === 'production' && r.status === 'active');
  const stagingReleases = releases.filter(r => r.environment === 'staging' && r.status === 'active');
  const devReleases = releases.filter(r => r.environment === 'development');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Release Lifecycle & Environment Matrix</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Stage progression gatekeeping. Enforces the strict rule: promote identical verified binaries across environments without rebuilding.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/releases/policies')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span>Configure Policies</span>
          </button>
          <button
            onClick={() => {
              if (artifacts.length > 0) openPromoteModalFor(artifacts[0].id, 'staging');
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/30 transition-all"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Promote Verified Artifact</span>
          </button>
        </div>
      </div>

      {/* Environments Matrix Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Development Environment */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                <h2 className="text-sm font-semibold text-white">Development</h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">{artifacts.filter(a => a.release_stage === 'development').length} candidates</span>
            </div>

            <p className="text-xs text-slate-400">
              Initial landing stage for fresh builds and candidate artifacts undergoing tests.
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {artifacts.filter(a => a.release_stage === 'development').length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No artifacts in development stage.</p>
              ) : (
                artifacts.filter(a => a.release_stage === 'development').map((a) => (
                  <div key={a.id} className="p-3 bg-slate-900 rounded-lg border border-slate-800 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{a.name} v{a.version}</span>
                      <StatusBadge status={a.verification_status} type="verification" />
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                      <span className="font-mono text-slate-500">{a.project_name}</span>
                      <button
                        onClick={() => openPromoteModalFor(a.id, 'staging')}
                        className="text-cyan-400 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>Promote</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Staging Environment */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
                <h2 className="text-sm font-semibold text-white">Staging (Pre-Prod)</h2>
              </div>
              <span className="text-[11px] font-mono text-cyan-400">{stagingReleases.length} active</span>
            </div>

            <p className="text-xs text-slate-400">
              Pre-production environment. Artifacts must satisfy integrity and basic security checks.
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {stagingReleases.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No active staging deployments.</p>
              ) : (
                stagingReleases.map((r) => (
                  <div key={r.id} className="p-3 bg-cyan-950/20 border border-cyan-800/40 rounded-lg text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{r.artifact_name || 'Artifact'} v{r.version}</span>
                      <StatusBadge status="staging" type="stage" />
                    </div>
                    <p className="text-[11px] text-slate-300">{r.release_notes || 'Active staging release.'}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                      <span className="font-mono text-slate-500">{r.project_name}</span>
                      {r.artifact_id && (
                        <button
                          onClick={() => openPromoteModalFor(r.artifact_id!, 'production')}
                          className="text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                        >
                          <span>Promote to Prod</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Production Environment */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <h2 className="text-sm font-semibold text-white">Production</h2>
              </div>
              <span className="text-[11px] font-mono text-emerald-400">{prodReleases.length} live</span>
            </div>

            <p className="text-xs text-slate-400">
              Protected production environment. Enforces strict zero-critical CVE policy and full SHA-256 integrity match.
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {prodReleases.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No production releases deployed.</p>
              ) : (
                prodReleases.map((r) => (
                  <div key={r.id} className="p-3 bg-emerald-950/20 border border-emerald-800/40 rounded-lg text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{r.artifact_name || 'Artifact'} v{r.version}</span>
                      <StatusBadge status="production" type="stage" />
                    </div>
                    <p className="text-[11px] text-slate-300">{r.release_notes}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 font-mono">
                      <span>{r.project_name}</span>
                      <span>{new Date(r.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Promotion Audit Log Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Promotion Audit Trail</h2>
            <p className="text-xs text-slate-400">Historical records of artifact transitions between environments.</p>
          </div>
        </div>

        {promotions.length === 0 ? (
          <p className="text-xs text-slate-500 p-8 text-center">No promotion events logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Transition</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Operator</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {promotions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <span className="capitalize text-slate-400">{p.from_environment}</span>
                        <ArrowRight className="w-3 h-3 text-cyan-400" />
                        <span className="capitalize font-semibold text-emerald-400">{p.to_environment}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        {p.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">{p.promoted_by}</td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate" title={p.notes}>{p.notes || 'N/A'}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{new Date(p.promoted_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Promotion Modal */}
      <Modal
        isOpen={promoteModalOpen}
        onClose={() => setPromoteModalOpen(false)}
        title="Promote Artifact Between Environments"
        subtitle="Policy engine automatically evaluates integrity, provenance, and security criteria."
      >
        <form onSubmit={handlePromote} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Target Artifact</label>
            <select
              value={selectedArtifactId}
              onChange={(e) => handleArtifactChange(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
              required
            >
              {artifacts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} v{a.version} (Currently: {a.release_stage.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Target Environment</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTargetEnvChange('staging')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all ${
                  targetEnv === 'staging'
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                Staging (Pre-Prod)
              </button>
              <button
                type="button"
                onClick={() => handleTargetEnvChange('production')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all ${
                  targetEnv === 'production'
                    ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                Production
              </button>
            </div>
          </div>

          {/* Policy Evaluation Checklist */}
          {checkingPolicy ? (
            <LoadingSpinner message="Checking backend release policies..." />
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
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <div>
                    <span className="font-bold">
                      {eligibility.eligible ? 'Policy Verification Passed' : 'Promotion Gate Blocked'}
                    </span>
                    <p className="text-[11px] opacity-80">Policy: {eligibility.policy_name}</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 rounded-lg p-3 border border-slate-800 space-y-1.5">
                <span className="font-semibold text-slate-300 block mb-1">Required Policy Gates:</span>
                {eligibility.checks?.map((chk: any) => (
                  <div key={chk.name} className="flex items-center justify-between py-1 border-b border-slate-800/60 last:border-0">
                    <span className="text-slate-200">{chk.name}</span>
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
                  <span className="font-semibold">Rejection Reasons:</span>
                  <ul className="list-disc list-inside text-[11px]">
                    {eligibility.reasons.map((r: string, idx: number) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null}

          {promoteError && (
            <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-400">
              {promoteError}
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Release Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Automated promotion to production following QA signoff"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setPromoteModalOpen(false)}
              className="px-4 py-2 rounded-lg text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!eligibility?.eligible || promoting}
              className="px-5 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition-all"
            >
              {promoting ? 'Promoting...' : `Promote to ${targetEnv.toUpperCase()}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
