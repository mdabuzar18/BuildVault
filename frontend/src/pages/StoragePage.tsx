import React, { useState, useEffect } from 'react';
import {
  HardDrive, FolderGit2, Package, Archive, ShieldCheck,
  RefreshCw, AlertTriangle, ArrowRight, CheckCircle2
} from 'lucide-react';
import { api } from '../services/api';
import { StorageOverview } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { HashDisplay } from '../components/common/HashDisplay';
import { Modal } from '../components/common/Modal';

export const StoragePage: React.FC = () => {
  const [storage, setStorage] = useState<StorageOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [cleanupPreview, setCleanupPreview] = useState<any | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [calculatingPreview, setCalculatingPreview] = useState(false);

  const fetchStorage = async () => {
    try {
      setLoading(true);
      const data = await api.getStorageOverview();
      setStorage(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStorage();
  }, []);

  const handleOpenCleanupPreview = async () => {
    setPreviewModalOpen(true);
    setCalculatingPreview(true);
    try {
      const data = await api.getStorageCleanupPreview();
      setCleanupPreview(data);
    } catch (err: any) {
      alert(`Preview calculation error: ${err.message}`);
    } finally {
      setCalculatingPreview(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  if (loading) return <LoadingSpinner message="Querying filesystem storage & disk allocation..." />;
  if (!storage) return <div className="text-rose-400">Unable to load storage overview.</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Artifact Storage Management</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Local filesystem binary vault allocation, project breakdown, and retention lifecycle policies.
          </p>
        </div>

        <button
          onClick={handleOpenCleanupPreview}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 transition-colors self-start sm:self-auto"
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>Retention Cleanup Preview</span>
        </button>
      </div>

      {/* Main Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <span className="text-xs font-medium text-slate-400 block mb-1">BUILDVAULT STORAGE</span>
          <span className="text-2xl font-bold text-white">{formatBytes(storage.buildvault_storage_bytes)}</span>
          <span className="text-[11px] text-slate-500 block mt-1">Total physical binaries</span>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <span className="text-xs font-medium text-slate-400 block mb-1">MANAGED FILES</span>
          <span className="text-2xl font-bold text-cyan-400">{storage.artifact_files_count}</span>
          <span className="text-[11px] text-slate-500 block mt-1">In local storage dir</span>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <span className="text-xs font-medium text-slate-400 block mb-1">ARCHIVED ARTIFACTS</span>
          <span className="text-2xl font-bold text-amber-400">{storage.archived_count}</span>
          <span className="text-[11px] text-slate-500 block mt-1">Excluded from default views</span>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <span className="text-xs font-medium text-slate-400 block mb-1">FREE DISK SPACE</span>
          <span className="text-2xl font-bold text-emerald-400">{formatBytes(storage.free_disk_bytes)}</span>
          <span className="text-[11px] text-slate-500 block mt-1">Available on local Mac</span>
        </div>
      </div>

      {/* Breakdown Grid: Project & File Type */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Storage by Project */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Storage Breakdown by Project</h2>
          <div className="space-y-3">
            {storage.by_project.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No project storage recorded.</p>
            ) : (
              storage.by_project.map((p) => {
                const total = storage.buildvault_storage_bytes || 1;
                const pct = Math.round((p.size_bytes / total) * 100);
                return (
                  <div key={p.project_id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-200">{p.project_name}</span>
                      <span className="text-slate-400 font-mono">
                        {formatBytes(p.size_bytes)} ({pct}%)
                      </span>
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

        {/* Storage by File Format */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Storage by Artifact Format</h2>
          <div className="space-y-3">
            {storage.by_file_type.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No file formats recorded.</p>
            ) : (
              storage.by_file_type.map((ft) => {
                const total = storage.buildvault_storage_bytes || 1;
                const pct = Math.round((ft.size_bytes / total) * 100);
                return (
                  <div key={ft.file_type} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono text-slate-200 font-medium uppercase">{ft.file_type}</span>
                      <span className="text-slate-400 font-mono">
                        {formatBytes(ft.size_bytes)} ({ft.count} files)
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Largest Artifacts Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-white">Largest Stored Artifacts in Vault</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
              <tr>
                <th className="py-3 px-4 font-semibold">Artifact</th>
                <th className="py-3 px-4 font-semibold">Version</th>
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-4 font-semibold">Filename</th>
                <th className="py-3 px-4 font-semibold">Size</th>
                <th className="py-3 px-4 font-semibold">SHA-256</th>
                <th className="py-3 px-4 font-semibold">Uploaded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {storage.largest_artifacts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-semibold text-slate-200">{a.name}</td>
                  <td className="py-3 px-4 font-mono text-cyan-400">v{a.version}</td>
                  <td className="py-3 px-4 text-slate-300">{a.project_name}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">{a.file_name}</td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-200">{formatBytes(a.file_size)}</td>
                  <td className="py-3 px-4">
                    <HashDisplay hash={a.sha256} />
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500">{new Date(a.uploaded_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Retention Cleanup Preview Modal */}
      <Modal
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title="Retention Policy Simulation & Cleanup Preview"
        subtitle="Evaluates artifacts qualifying for cleanup under 90-day unreleased retention policy."
      >
        {calculatingPreview ? (
          <LoadingSpinner message="Calculating reclaimable storage bytes..." />
        ) : cleanupPreview ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Qualifying Candidates</span>
                <span className="text-lg font-bold text-cyan-400">{cleanupPreview.qualifying_count} artifacts</span>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Potential Reclaimable Space</span>
                <span className="text-lg font-bold text-emerald-400">{formatBytes(cleanupPreview.reclaimable_bytes)}</span>
              </div>
            </div>

            <div className="p-3 bg-emerald-950/20 border border-emerald-800/40 rounded-lg text-emerald-300 space-y-1">
              <span className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Release Safety Guarantee Enforced
              </span>
              <p className="text-[11px] opacity-90">
                BuildVault protects {cleanupPreview.protected_count} artifacts currently referenced by active releases. Protected release binaries will never be deleted automatically.
              </p>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Close Preview
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
