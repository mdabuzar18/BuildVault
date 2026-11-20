import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  FolderGit2, Package, CheckCircle2, AlertTriangle,
  Rocket, HardDrive, ShieldAlert, ArrowUpRight, Plus,
  FileCheck, Shield, Clock, Terminal, Activity
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, BarChart, Bar, PieChart, Pie, Cell
} from 'recharts';
import { MetricCard } from '../components/common/MetricCard';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { api } from '../services/api';
import { DashboardStats } from '../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const context = useOutletContext<{ openUploadModal: () => void }>();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const handleUploaded = () => fetchStats();
    window.addEventListener('bv:artifact-uploaded', handleUploaded);
    return () => window.removeEventListener('bv:artifact-uploaded', handleUploaded);
  }, []);

  if (loading) return <LoadingSpinner message="Querying BuildVault operational metrics..." />;
  if (error || !stats) {
    return (
      <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
        Error loading dashboard: {error}
      </div>
    );
  }

  const formatStorage = (bytes: number) => {
    if (bytes >= 1024 * 1024 * 1024) {
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Overview Dashboard</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time software artifact integrity, build provenance, and release lifecycle metrics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/projects')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <FolderGit2 className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>
          <button
            onClick={() => navigate('/integrity')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Verify Integrity</span>
          </button>
          <button
            onClick={context?.openUploadModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm shadow-cyan-600/30 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Artifact</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <MetricCard
          title="Projects"
          value={stats.total_projects}
          subtitle="Active repositories"
          icon={<FolderGit2 className="w-4 h-4 text-cyan-400" />}
          highlightColor="cyan"
        />
        <MetricCard
          title="Artifacts"
          value={stats.total_artifacts}
          subtitle="Managed binaries"
          icon={<Package className="w-4 h-4 text-cyan-400" />}
          highlightColor="cyan"
        />
        <MetricCard
          title="Verified"
          value={stats.verified_artifacts}
          subtitle="100% Bitstream match"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          highlightColor="emerald"
        />
        <MetricCard
          title="Tamper Alerts"
          value={stats.integrity_failures}
          subtitle="Integrity mismatches"
          icon={<AlertTriangle className="w-4 h-4 text-rose-400" />}
          highlightColor={stats.integrity_failures > 0 ? "rose" : "slate"}
        />
        <MetricCard
          title="Pending Rel."
          value={stats.pending_releases}
          subtitle="Ready for staging/prod"
          icon={<Rocket className="w-4 h-4 text-amber-400" />}
          highlightColor="amber"
        />
        <MetricCard
          title="Vault Storage"
          value={formatStorage(stats.storage_usage_bytes)}
          subtitle="Local binary storage"
          icon={<HardDrive className="w-4 h-4 text-slate-400" />}
          highlightColor="slate"
        />
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Artifact Upload Activity Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Artifact Uploads Over Time</h2>
              <p className="text-xs text-slate-400">7-day ingestion trend across all registered projects</p>
            </div>
            <span className="text-[11px] font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
              Live Ingest Stream
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.uploads_over_time} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorUploads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                  itemStyle={{ color: '#38bdf8' }}
                />
                <Area type="monotone" dataKey="count" name="Artifacts" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#colorUploads)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Security Severity Distribution */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-white">Security Vulnerabilities</h2>
              <button
                onClick={() => navigate('/security')}
                className="text-xs text-cyan-400 hover:underline flex items-center gap-0.5"
              >
                <span>View Center</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">Categorized findings from Trivy & BuildVault scanner</p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.security_severity_distribution} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="severity" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="count" name="Findings" radius={[4, 4, 0, 0]}>
                  {stats.security_severity_distribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-800 text-center">
            {stats.security_severity_distribution.map((s) => (
              <div key={s.severity} className="flex flex-col">
                <span className="text-xs font-bold text-white">{s.count}</span>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider">{s.severity}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Second Row: Verification Summary & Recent Operational Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Artifact Formats Breakdown */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-1">Artifact Package Distribution</h2>
          <p className="text-xs text-slate-400 mb-4">Supported binary archives cataloged in vault</p>
          
          <div className="space-y-3">
            {stats.artifact_types.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No artifacts uploaded yet</p>
            ) : (
              stats.artifact_types.map((t) => {
                const total = stats.total_artifacts || 1;
                const pct = Math.round((t.count / total) * 100);
                return (
                  <div key={t.type} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono text-slate-300 font-medium">{t.type}</span>
                      <span className="text-slate-400">{t.count} ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-cyan-500 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Operational Activity Stream */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Recent Immutable Activity Log</h2>
              <p className="text-xs text-slate-400">Audit trail of uploads, verifications, and release promotions</p>
            </div>
            <button
              onClick={() => navigate('/audit')}
              className="text-xs text-cyan-400 hover:underline flex items-center gap-0.5"
            >
              <span>Full Audit Stream</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {stats.recent_activity.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent activity recorded</p>
            ) : (
              stats.recent_activity.map((act) => (
                <div key={act.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        act.status === 'success' ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                    />
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-200 capitalize font-mono">
                          {act.action.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                          {act.resource}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Actor: <span className="text-slate-300 font-mono">{act.actor}</span>
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
