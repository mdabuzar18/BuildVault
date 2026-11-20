import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sliders, ShieldCheck, ArrowLeft, Check, AlertCircle,
  Save, Info, CheckCircle2, Lock
} from 'lucide-react';
import { api } from '../services/api';
import { ReleasePolicy } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const ReleasePoliciesPage: React.FC = () => {
  const navigate = useNavigate();
  const [policies, setPolicies] = useState<ReleasePolicy[]>([]);
  const [currentPolicy, setCurrentPolicy] = useState<ReleasePolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [requireIntegrity, setRequireIntegrity] = useState(true);
  const [requireProvenance, setRequireProvenance] = useState(true);
  const [requireSbom, setRequireSbom] = useState(false);
  const [maxCritical, setMaxCritical] = useState(0);
  const [maxHigh, setMaxHigh] = useState(2);

  const fetchPolicy = async () => {
    try {
      setLoading(true);
      const data = await api.getReleasePolicies();
      setPolicies(data);
      if (data.length > 0) {
        const pol = data[0];
        setCurrentPolicy(pol);
        setName(pol.name);
        setDescription(pol.description);
        setRequireIntegrity(pol.require_integrity_verified);
        setRequireProvenance(pol.require_provenance);
        setRequireSbom(pol.require_sbom);
        setMaxCritical(pol.max_critical_vulns);
        setMaxHigh(pol.max_high_vulns);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicy();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPolicy) return;
    setSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      await api.updateReleasePolicy(currentPolicy.id, {
        name,
        description,
        require_integrity_verified: requireIntegrity,
        require_provenance: requireProvenance,
        require_sbom: requireSbom,
        max_critical_vulns: Number(maxCritical),
        max_high_vulns: Number(maxHigh),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save policy');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading enterprise release policies..." />;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <button
          onClick={() => navigate('/releases')}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Releases</span>
        </button>
      </div>

      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/60 border border-cyan-800/40 flex items-center justify-center text-cyan-400">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Release Gate & Promotion Policy</h1>
            <p className="text-xs text-slate-400">
              Configure backend-enforced requirements before any artifact can be promoted to Staging or Production.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {saveSuccess && (
          <div className="p-3 mb-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Release policy updated successfully. New rules are now active!</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Policy Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500 font-medium"
              required
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-800">
            <h3 className="font-semibold text-slate-200 uppercase text-[11px] tracking-wider">Gate Requirements</h3>

            {/* Rule 1: Integrity */}
            <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-lg border border-slate-800 hover:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requireIntegrity}
                onChange={(e) => setRequireIntegrity(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-0"
              />
              <div className="space-y-0.5">
                <span className="font-semibold text-slate-200 block">Require SHA-256 Bitstream Integrity Verified</span>
                <span className="text-slate-400 text-[11px] block">
                  Blocks promotion if physical stored binary does not match its registered cryptographic hash.
                </span>
              </div>
            </label>

            {/* Rule 2: Provenance */}
            <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-lg border border-slate-800 hover:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requireProvenance}
                onChange={(e) => setRequireProvenance(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-0"
              />
              <div className="space-y-0.5">
                <span className="font-semibold text-slate-200 block">Require Recorded Build Provenance</span>
                <span className="text-slate-400 text-[11px] block">
                  Blocks promotion if git commit SHA, branch, builder identity, or CI workflow is missing.
                </span>
              </div>
            </label>

            {/* Rule 3: SBOM */}
            <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-lg border border-slate-800 hover:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requireSbom}
                onChange={(e) => setRequireSbom(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-0"
              />
              <div className="space-y-0.5">
                <span className="font-semibold text-slate-200 block">Require Software Bill of Materials (SBOM)</span>
                <span className="text-slate-400 text-[11px] block">
                  Requires a CycloneDX or SPDX SBOM to be generated and attached to the artifact before promotion.
                </span>
              </div>
            </label>
          </div>

          {/* Vulnerability Thresholds */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <h3 className="font-semibold text-slate-200 uppercase text-[11px] tracking-wider">Vulnerability Threshold Gates</h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800">
                <label className="block text-slate-300 font-semibold mb-1">Max Critical Vulnerabilities Allowed</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={maxCritical}
                  onChange={(e) => setMaxCritical(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-slate-200 text-xs font-mono"
                />
                <span className="text-[10px] text-slate-500 block mt-1">Recommended: 0 (Zero critical CVEs)</span>
              </div>

              <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800">
                <label className="block text-slate-300 font-semibold mb-1">Max High Vulnerabilities Allowed</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={maxHigh}
                  onChange={(e) => setMaxHigh(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-slate-200 text-xs font-mono"
                />
                <span className="text-[10px] text-slate-500 block mt-1">Recommended: 2 or less</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/30 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving Policy...' : 'Save & Enforce Policy'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
