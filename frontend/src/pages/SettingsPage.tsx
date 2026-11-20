import React, { useState, useEffect } from 'react';
import {
  Settings, Users, Key, Terminal, ExternalLink,
  Shield, RefreshCw, CheckCircle2, Copy, Check
} from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const SettingsPage: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [reseeding, setReseeding] = useState(false);
  const [reseedDone, setReseedDone] = useState(false);

  useEffect(() => {
    const u = api.getCurrentUser();
    setCurrentUser(u);
    if (u?.role === 'admin') {
      api.listUsers().then(setUsers).catch(console.error).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleReseed = async () => {
    if (confirm('Reseed demo data now? This will reset demo projects, test artifacts, and sample scans.')) {
      setReseeding(true);
      try {
        await api.reseedDemoData();
        setReseedDone(true);
        setTimeout(() => setReseedDone(false), 3000);
        alert('Demo data reseeded successfully!');
      } catch (err: any) {
        alert(err.message);
      } finally {
        setReseeding(false);
      }
    }
  };

  if (loading) return <LoadingSpinner message="Loading platform configuration..." />;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Platform Configuration & Settings</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            System identity, API endpoints, self-hosted runner integration, and RBAC user management.
          </p>
        </div>
      </div>

      {/* System Overview Card */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white">System Architecture & Service Discovery</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400 block font-mono text-[10px] uppercase">Service Name</span>
            <span className="font-bold text-white">BuildVault Engine</span>
            <span className="text-[11px] text-cyan-400 block font-mono">v1.0.0 (Local Mac Compose)</span>
          </div>
          <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400 block font-mono text-[10px] uppercase">Interactive API Docs</span>
            <span className="font-bold text-white">OpenAPI / Swagger</span>
            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1 font-mono"
            >
              <span>Explore /docs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400 block font-mono text-[10px] uppercase">Backend Health Endpoint</span>
            <span className="font-bold text-white">GET /api/health</span>
            <span className="text-[11px] text-emerald-400 block font-mono">Status: Healthy</span>
          </div>
        </div>
      </div>

      {/* CI Runner Integration Guide */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">GitHub Actions Self-Hosted Runner Integration</h2>
        </div>
        <p className="text-xs text-slate-400">
          BuildVault runs locally without cloud hosting. Configure a local self-hosted runner to allow GitHub Actions workflows to communicate directly with BuildVault API.
        </p>

        <div className="space-y-3 text-xs font-mono">
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5">
            <span className="text-slate-400 text-[11px]">1. Set environment variables on runner:</span>
            <p className="text-cyan-400">export BUILDVAULT_URL="http://localhost:8000"</p>
            <p className="text-cyan-400">export BUILDVAULT_CI_TOKEN="bv_ci_YOUR_PROJECT_SCOPED_TOKEN"</p>
          </div>

          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5">
            <span className="text-slate-400 text-[11px]">2. Upload artifacts in CI steps via curl:</span>
            <pre className="text-slate-300 overflow-x-auto text-[11px]">
{`curl -X POST "$BUILDVAULT_URL/api/ci/artifacts/upload" \\
  -H "X-CI-Token: $BUILDVAULT_CI_TOKEN" \\
  -F "file=@dist/app-v1.0.0.tar.gz" \\
  -F "name=my-microservice" \\
  -F "version=1.0.0" \\
  -F "commit_sha=$GITHUB_SHA" \\
  -F "branch=$GITHUB_REF_NAME" \\
  -F "build_number=$GITHUB_RUN_NUMBER"`}
            </pre>
          </div>
        </div>
      </div>

      {/* RBAC Users List (Admin Only) */}
      {currentUser?.role === 'admin' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">User Accounts & Role-Based Access Control (RBAC)</h2>
              <p className="text-xs text-slate-400">Standard system roles: Admin (full control), Developer (create/promote), Viewer (read-only).</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Username</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Assigned Role</th>
                  <th className="py-3 px-4 font-semibold">Account Status</th>
                  <th className="py-3 px-4 font-semibold">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-200">{u.username}</td>
                    <td className="py-3 px-4 text-slate-400 font-mono">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-slate-900 text-cyan-400 border border-slate-800">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-emerald-400 font-medium">Active</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Developer Seed Controls */}
      {currentUser?.role === 'admin' && (
        <div className="bg-card border border-border rounded-xl p-6 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Reset & Reseed Demo Data</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Populates realistic sample projects, binaries on disk, SBOMs, scans, and releases for testing.
            </p>
          </div>
          <button
            onClick={handleReseed}
            disabled={reseeding}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reseeding ? 'animate-spin text-cyan-400' : ''}`} />
            <span>{reseeding ? 'Reseeding...' : 'Reseed Demo Data'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
