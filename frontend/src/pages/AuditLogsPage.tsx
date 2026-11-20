import React, { useState, useEffect } from 'react';
import {
  History, Search, Filter, ShieldCheck, CheckCircle2,
  XCircle, Clock, Eye, Download, User, Activity
} from 'lucide-react';
import { api } from '../services/api';
import { AuditLog } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedAction, setSelectedAction] = useState('');
  const [selectedResource, setSelectedResource] = useState('');
  const [inspectLog, setInspectLog] = useState<AuditLog | null>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await api.getAuditLogs({
        action: selectedAction || undefined,
        resource: selectedResource || undefined,
        search: search || undefined,
      });
      setLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedAction, selectedResource]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs();
  };

  if (loading) return <LoadingSpinner message="Querying tamper-evident immutable audit log stream..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Enterprise Audit Trail</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable, append-only operational log recording all security events, verifications, and promotions.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search audit trail by actor, action, resource, or JSON details..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">Filter Action</label>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Actions</option>
              <option value="upload_artifact">Upload Artifact</option>
              <option value="download_artifact">Download Artifact</option>
              <option value="verify_artifact">Verify Artifact</option>
              <option value="verify_candidate">Verify Candidate (Tamper)</option>
              <option value="promote_release">Promote Release</option>
              <option value="generate_sbom">Generate SBOM</option>
              <option value="scan_artifact">Security Scan</option>
              <option value="create_project">Create Project</option>
              <option value="create_ci_token">Create CI Token</option>
              <option value="login_success">Login Success</option>
              <option value="login_failed">Login Failed</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">Filter Resource</label>
            <select
              value={selectedResource}
              onChange={(e) => setSelectedResource(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Resources</option>
              <option value="artifact">Artifact</option>
              <option value="release">Release</option>
              <option value="project">Project</option>
              <option value="sbom">SBOM</option>
              <option value="security_scan">Security Scan</option>
              <option value="ci_token">CI Token</option>
              <option value="user">User</option>
            </select>
          </div>

          <div className="flex items-end">
            <span className="text-[11px] font-mono text-slate-500">
              {logs.length} events logged in database
            </span>
          </div>
        </div>
      </div>

      {/* Audit Stream Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
              <tr>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Resource</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">IP Address</th>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {logs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => setInspectLog(log)}
                  className="hover:bg-slate-800/40 cursor-pointer transition-colors group"
                >
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                        log.status === 'success'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-rose-500/10 text-rose-400'
                      }`}
                    >
                      {log.status === 'success' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {log.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-200 capitalize group-hover:text-cyan-400 transition-colors">
                    {log.action.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                      {log.resource}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-cyan-400 font-medium">
                    {log.actor}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                    {log.ip_address || '127.0.0.1'}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectLog(log);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-cyan-400 hover:bg-slate-800"
                      title="Inspect event details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Event Modal */}
      {inspectLog && (
        <Modal
          isOpen={!!inspectLog}
          onClose={() => setInspectLog(null)}
          title="Audit Record Inspection"
          subtitle={`Event ID: ${inspectLog.id}`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-900 p-3 rounded-lg border border-slate-800">
              <div>
                <span className="text-slate-400 block mb-0.5">Action</span>
                <span className="font-mono font-semibold text-slate-200">{inspectLog.action}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Actor</span>
                <span className="font-mono font-semibold text-cyan-400">{inspectLog.actor}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Resource & Target ID</span>
                <span className="font-mono text-slate-200">{inspectLog.resource}: {inspectLog.resource_id}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Recorded Timestamp</span>
                <span className="text-slate-200">{new Date(inspectLog.timestamp).toISOString()}</span>
              </div>
            </div>

            <div>
              <span className="font-semibold text-slate-300 block mb-1">Structured JSON Details</span>
              <pre className="bg-slate-950 p-4 rounded-lg font-mono text-xs text-cyan-300 border border-slate-800 overflow-x-auto">
                {(() => {
                  try {
                    return JSON.stringify(JSON.parse(inspectLog.details_json), null, 2);
                  } catch {
                    return inspectLog.details_json;
                  }
                })()}
              </pre>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
