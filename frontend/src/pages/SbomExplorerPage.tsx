import React, { useState, useEffect } from 'react';
import {
  FileCode2, Download, Search, RefreshCw,
  Package, ShieldCheck, CheckCircle2, AlertCircle,
  GitCompare, ArrowRight, Plus, Minus
} from 'lucide-react';
import { api } from '../services/api';
import { Artifact, SbomDetail } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const SbomExplorerPage: React.FC = () => {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [selectedArtifactId, setSelectedArtifactId] = useState('');
  const [sbom, setSbom] = useState<SbomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [search, setSearch] = useState('');

  // SBOM Diff mode
  const [activeMode, setActiveMode] = useState<'inspect' | 'compare'>('inspect');
  const [compareBaseId, setCompareBaseId] = useState('');
  const [compareTargetId, setCompareTargetId] = useState('');
  const [compareResult, setCompareResult] = useState<any | null>(null);
  const [comparing, setComparing] = useState(false);

  const fetchArtifacts = async () => {
    try {
      setLoading(true);
      const arts = await api.getArtifacts();
      setArtifacts(arts);
      if (arts.length > 0) {
        setSelectedArtifactId(arts[0].id);
        setCompareBaseId(arts[0].id);
        if (arts.length > 1) {
          setCompareTargetId(arts[1].id);
        }
        loadSbom(arts[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadSbom = async (artId: string) => {
    try {
      const data = await api.getArtifactSbom(artId);
      setSbom(data);
    } catch {
      setSbom(null);
    }
  };

  useEffect(() => {
    fetchArtifacts();
  }, []);

  const handleSelectArtifact = (artId: string) => {
    setSelectedArtifactId(artId);
    loadSbom(artId);
  };

  const handleGenerate = async () => {
    if (!selectedArtifactId) return;
    setGenerating(true);
    try {
      const data = await api.generateSbom(selectedArtifactId);
      setSbom(data);
    } catch (err: any) {
      alert(`SBOM generation error: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleRunCompare = async () => {
    if (!compareBaseId || !compareTargetId) return;
    setComparing(true);
    try {
      const res = await api.compareSboms(compareBaseId, compareTargetId);
      setCompareResult(res);
    } catch (err: any) {
      alert(`Comparison error: ${err.message}`);
    } finally {
      setComparing(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading Software Bill of Materials (SBOM) catalog..." />;

  const filteredComponents = sbom?.components.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.version.toLowerCase().includes(search.toLowerCase()) ||
    c.licenses.some(l => l.toLowerCase().includes(search.toLowerCase())) ||
    c.purl.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Software Bill of Materials (SBOM) Explorer</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Cryptographic dependency manifests, license compliance auditing, and package provenance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-900 border border-slate-700 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setActiveMode('inspect')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                activeMode === 'inspect'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Component Inspector
            </button>
            <button
              onClick={() => setActiveMode('compare')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                activeMode === 'compare'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Compare SBOMs (Diff)
            </button>
          </div>

          {activeMode === 'inspect' && sbom && (
            <a
              href={api.getSbomDownloadUrl(selectedArtifactId)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CycloneDX</span>
            </a>
          )}
        </div>
      </div>

      {activeMode === 'compare' ? (
        /* SBOM Comparison / Diff View */
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Compare Dependencies Between Two Artifacts</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Base Artifact (Before)</label>
                <select
                  value={compareBaseId}
                  onChange={(e) => setCompareBaseId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  {artifacts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} v{a.version}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Target Artifact (After / New Version)</label>
                <select
                  value={compareTargetId}
                  onChange={(e) => setCompareTargetId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  {artifacts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} v{a.version}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={handleRunCompare}
                disabled={comparing}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5 transition-all shadow-sm"
              >
                <GitCompare className="w-4 h-4" />
                <span>{comparing ? 'Calculating Diff...' : 'Run SBOM Comparison'}</span>
              </button>
            </div>
          </div>

          {compareResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-card border border-emerald-900/30 rounded-xl p-4 bg-emerald-950/10">
                  <span className="text-xl font-bold text-emerald-400">+{compareResult.added_count}</span>
                  <span className="text-xs text-slate-400 block mt-1">Packages Added</span>
                </div>
                <div className="bg-card border border-rose-900/30 rounded-xl p-4 bg-rose-950/10">
                  <span className="text-xl font-bold text-rose-400">-{compareResult.removed_count}</span>
                  <span className="text-xs text-slate-400 block mt-1">Packages Removed</span>
                </div>
                <div className="bg-card border border-cyan-900/30 rounded-xl p-4 bg-cyan-950/10">
                  <span className="text-xl font-bold text-cyan-400">{compareResult.updated_count}</span>
                  <span className="text-xs text-slate-400 block mt-1">Version Changes</span>
                </div>
              </div>

              {/* Version Changes */}
              {compareResult.updated.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase font-mono text-cyan-400 tracking-wider">
                    Package Version Upgrades / Downgrades
                  </h3>
                  <div className="divide-y divide-slate-800 text-xs">
                    {compareResult.updated.map((u: any) => (
                      <div key={u.name} className="py-2.5 flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{u.name}</span>
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span className="text-slate-400">{u.base_version}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="text-cyan-400 font-bold">{u.target_version}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Added Packages */}
              {compareResult.added.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase font-mono text-emerald-400 tracking-wider">
                    Newly Added Packages
                  </h3>
                  <div className="divide-y divide-slate-800 text-xs">
                    {compareResult.added.map((a: any) => (
                      <div key={a.name} className="py-2.5 flex items-center justify-between">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5 text-emerald-400" />
                          {a.name}
                        </span>
                        <span className="font-mono text-emerald-400">{a.version}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Removed Packages */}
              {compareResult.removed.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase font-mono text-rose-400 tracking-wider">
                    Removed Packages
                  </h3>
                  <div className="divide-y divide-slate-800 text-xs">
                    {compareResult.removed.map((r: any) => (
                      <div key={r.name} className="py-2.5 flex items-center justify-between">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Minus className="w-3.5 h-3.5 text-rose-400" />
                          {r.name}
                        </span>
                        <span className="font-mono text-rose-400">{r.version}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Artifact Selector Bar */}
          <div className="bg-card border border-border rounded-xl p-5">
        <label className="block text-xs font-semibold text-slate-300 mb-2">
          Select Artifact to Inspect SBOM
        </label>
        <select
          value={selectedArtifactId}
          onChange={(e) => handleSelectArtifact(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-medium"
        >
          {artifacts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} v{a.version} ({a.file_name}) — Project: {a.project_name || 'N/A'}
            </option>
          ))}
        </select>
      </div>

      {/* Main Content Area */}
      {!sbom ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 flex items-center justify-center mx-auto">
            <FileCode2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">No SBOM Generated for this Artifact</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
              Generate a standards-compliant CycloneDX 1.5 JSON manifest by analyzing the archive packages.
            </p>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="px-5 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition-all disabled:opacity-50 inline-flex items-center gap-2"
          >
            {generating && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            <span>{generating ? 'Scanning & Generating CycloneDX...' : 'Generate CycloneDX SBOM'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Metadata Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400 block mb-1">SPEC FORMAT</span>
              <span className="text-lg font-bold font-mono text-cyan-400 uppercase">{sbom.format}</span>
              <span className="text-[11px] text-slate-500 block mt-1">Version {sbom.version}</span>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400 block mb-1">TOTAL COMPONENTS</span>
              <span className="text-lg font-bold text-white">{sbom.component_count}</span>
              <span className="text-[11px] text-slate-500 block mt-1">Discovered packages</span>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400 block mb-1">UNIQUE LICENSES</span>
              <span className="text-lg font-bold text-emerald-400">
                {new Set(sbom.components.flatMap(c => c.licenses)).size}
              </span>
              <span className="text-[11px] text-slate-500 block mt-1">Detected in graph</span>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400 block mb-1">GENERATION DATE</span>
              <span className="text-xs font-mono text-slate-300 block truncate">
                {new Date(sbom.created_at).toLocaleDateString()}
              </span>
              <span className="text-[11px] text-slate-500 block mt-1">Immutable manifest</span>
            </div>
          </div>

          {/* Component Search & Table */}
          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Discovered Components ({filteredComponents.length})</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter components or licenses..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Package Name</th>
                    <th className="py-3 px-4 font-semibold">Version</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">License</th>
                    <th className="py-3 px-4 font-semibold">Package URL (PURL)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredComponents.map((c, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-200">
                        {c.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-cyan-400">
                        {c.version}
                      </td>
                      <td className="py-3 px-4 font-mono uppercase text-slate-400">
                        {c.type}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-900 text-emerald-400 border border-slate-800">
                          {c.licenses.join(', ') || 'Unspecified'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400 text-[11px] max-w-xs truncate" title={c.purl}>
                        {c.purl || 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};
