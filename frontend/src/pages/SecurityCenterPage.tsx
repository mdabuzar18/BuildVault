import React, { useState, useEffect } from 'react';
import {
  ShieldAlert, ShieldCheck, RefreshCw, Search,
  Filter, AlertTriangle, ExternalLink, Package, Check
} from 'lucide-react';
import { api } from '../services/api';
import { SecurityFinding, SecurityScanSummary, Artifact } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';

export const SecurityCenterPage: React.FC = () => {
  const [findings, setFindings] = useState<SecurityFinding[]>([]);
  const [scans, setScans] = useState<SecurityScanSummary[]>([]);
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [severityFilter, setSeverityFilter] = useState('');
  const [search, setSearch] = useState('');

  // Scan Trigger Modal
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [selectedArtForScan, setSelectedArtForScan] = useState('');
  const [scanning, setScanning] = useState(false);

  const fetchSecurityData = async () => {
    try {
      setLoading(true);
      const [fnds, scs, dash, arts] = await Promise.all([
        api.getSecurityFindings({ severity: severityFilter || undefined, search: search || undefined }),
        api.getSecurityScans(),
        api.getSecurityDashboard(),
        api.getArtifacts(),
      ]);
      setFindings(fnds);
      setScans(scs);
      setDashboard(dash);
      setArtifacts(arts);
      if (arts.length > 0 && !selectedArtForScan) {
        setSelectedArtForScan(arts[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
  }, [severityFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSecurityData();
  };

  const handleRunScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArtForScan) return;
    setScanning(true);
    try {
      await api.scanArtifact(selectedArtForScan);
      setScanModalOpen(false);
      fetchSecurityData();
    } catch (err: any) {
      alert(`Scan failed: ${err.message}`);
    } finally {
      setScanning(false);
    }
  };

  if (loading) return <LoadingSpinner message="Querying security vulnerabilities & CVE catalog..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Security Center</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Automated dependency vulnerability scanner, CVE tracking, and release gate auditing.
          </p>
        </div>
        <button
          onClick={() => setScanModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm shadow-cyan-600/30 transition-all self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Run Vulnerability Scan</span>
        </button>
      </div>

      {/* Severity Breakdown Cards */}
      {dashboard && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-medium text-slate-400 block mb-1">TOTAL FINDINGS</span>
            <span className="text-2xl font-bold text-white">{dashboard.total_findings}</span>
            <span className="text-[11px] text-slate-500 block mt-1">Across all scans</span>
          </div>
          <div className="bg-card border border-rose-900/30 rounded-xl p-4 bg-rose-950/10">
            <span className="text-xs font-semibold text-rose-400 block mb-1">CRITICAL (SEV-1)</span>
            <span className="text-2xl font-bold text-rose-400">{dashboard.critical_count}</span>
            <span className="text-[11px] text-rose-500/80 block mt-1">Blocks production release</span>
          </div>
          <div className="bg-card border border-orange-900/30 rounded-xl p-4 bg-orange-950/10">
            <span className="text-xs font-semibold text-orange-400 block mb-1">HIGH (SEV-2)</span>
            <span className="text-2xl font-bold text-orange-400">{dashboard.high_count}</span>
            <span className="text-[11px] text-orange-500/80 block mt-1">Priority remediation</span>
          </div>
          <div className="bg-card border border-amber-900/30 rounded-xl p-4 bg-amber-950/10">
            <span className="text-xs font-semibold text-amber-400 block mb-1">MEDIUM (SEV-3)</span>
            <span className="text-2xl font-bold text-amber-400">{dashboard.medium_count}</span>
            <span className="text-[11px] text-amber-500/80 block mt-1">Acceptable in dev/staging</span>
          </div>
          <div className="bg-card border border-blue-900/30 rounded-xl p-4 bg-blue-950/10">
            <span className="text-xs font-semibold text-blue-400 block mb-1">LOW (SEV-4)</span>
            <span className="text-2xl font-bold text-blue-400">{dashboard.low_count}</span>
            <span className="text-[11px] text-blue-500/80 block mt-1">Informational</span>
          </div>
        </div>
      )}

      {/* Scanner Status Banner */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-950/60 border border-cyan-800/40 flex items-center justify-center text-cyan-400">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-slate-200">
              Active Scanner Engine: {dashboard?.scanner_name}
            </span>
            <p className="text-[11px] text-slate-400">
              {dashboard?.scanner_available
                ? 'Trivy binary detected in local system environment. Performing full filesystem and CVE database scans.'
                : 'Using BuildVault Built-in Security Engine with offline reference vulnerability matching (Log4Shell, Spring4Shell, Lodash Prototype Pollution, Axios CSRF).'}
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-card border border-border rounded-xl p-4">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by CVE identifier, package name, or title..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </form>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 w-full sm:w-48"
        >
          <option value="">All Severities</option>
          <option value="CRITICAL">Critical Only</option>
          <option value="HIGH">High Only</option>
          <option value="MEDIUM">Medium Only</option>
          <option value="LOW">Low Only</option>
        </select>
      </div>

      {/* Findings Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Vulnerability Findings ({findings.length})</h2>
        </div>

        {findings.length === 0 ? (
          <p className="text-xs text-slate-500 p-8 text-center">No vulnerabilities found matching current filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-4 font-semibold">Vulnerability (CVE)</th>
                  <th className="py-3 px-4 font-semibold">Affected Package</th>
                  <th className="py-3 px-4 font-semibold">Installed Version</th>
                  <th className="py-3 px-4 font-semibold">Fixed In</th>
                  <th className="py-3 px-4 font-semibold">Description</th>
                  <th className="py-3 px-4 font-semibold">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {findings.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <StatusBadge status={f.severity} type="severity" />
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                      {f.vulnerability_id}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-200">
                      {f.package_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {f.installed_version}
                    </td>
                    <td className="py-3 px-4 font-mono text-emerald-400 font-semibold">
                      {f.fixed_version}
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-sm truncate" title={f.description}>
                      {f.title || f.description}
                    </td>
                    <td className="py-3 px-4">
                      {f.primary_url && (
                        <a
                          href={f.primary_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-cyan-400 inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trigger Scan Modal */}
      <Modal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        title="Execute Vulnerability Scan"
        subtitle="Analyzes artifact binary or extracted package manifest against CVE database."
      >
        <form onSubmit={handleRunScan} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Select Target Artifact</label>
            <select
              value={selectedArtForScan}
              onChange={(e) => setSelectedArtForScan(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              required
            >
              {artifacts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} v{a.version} ({a.file_name})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setScanModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={scanning}
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50"
            >
              {scanning ? 'Scanning...' : 'Start Scan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
