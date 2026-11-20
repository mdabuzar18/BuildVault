import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package, Search, Filter, Download, CheckCircle2,
  AlertTriangle, Archive, Trash2, Plus, RefreshCw, Eye
} from 'lucide-react';
import { api } from '../services/api';
import { Artifact, Project } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { HashDisplay } from '../components/common/HashDisplay';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { UploadArtifactModal } from '../components/common/UploadArtifactModal';

export const ArtifactRegistryPage: React.FC = () => {
  const navigate = useNavigate();
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedStage, setSelectedStage] = useState('');
  const [selectedType, setSelectedType] = useState('');

  const fetchArtifacts = async () => {
    try {
      setLoading(true);
      const [artData, projData] = await Promise.all([
        api.getArtifacts({
          project_id: selectedProject || undefined,
          verification_status: selectedStatus || undefined,
          release_stage: selectedStage || undefined,
          file_type: selectedType || undefined,
          search: search || undefined,
        }),
        api.getProjects(),
      ]);
      setArtifacts(artData);
      setProjects(projData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArtifacts();
  }, [selectedProject, selectedStatus, selectedStage, selectedType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchArtifacts();
  };

  const handleQuickVerify = async (a: Artifact, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await api.verifyStoredArtifact(a.id);
      alert(`Verification complete: ${res.status.toUpperCase()}! Match: ${res.status === 'verified' ? 'YES' : 'NO'}`);
      fetchArtifacts();
    } catch (err: any) {
      alert(`Verification error: ${err.message}`);
    }
  };

  const handleArchive = async (a: Artifact, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.toggleArchiveArtifact(a.id);
      fetchArtifacts();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (a: Artifact, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Permanently delete artifact '${a.name} v${a.version}'? This cannot be undone.`)) {
      try {
        await api.deleteArtifact(a.id);
        fetchArtifacts();
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Artifact Registry</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable repository of binaries, build outputs, and cryptographic fingerprints.
          </p>
        </div>
        <button
          onClick={() => setUploadModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm shadow-cyan-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Upload Artifact</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by artifact name, version, file name, SHA-256 or commit..."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">Project</label>
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">Verification</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Statuses</option>
              <option value="verified">Verified (Match)</option>
              <option value="failed">Failed (Tampered)</option>
              <option value="pending">Pending</option>
              <option value="error">Error</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">Release Stage</label>
            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Stages</option>
              <option value="development">Development</option>
              <option value="staging">Staging</option>
              <option value="production">Production</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-slate-400 mb-1">File Type</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Formats</option>
              <option value="jar">JAR</option>
              <option value="war">WAR</option>
              <option value="zip">ZIP</option>
              <option value="tar.gz">TAR.GZ</option>
              <option value="binary">Binary</option>
            </select>
          </div>
        </div>
      </div>

      {/* Artifacts Table */}
      {loading ? (
        <LoadingSpinner message="Querying artifact vault..." />
      ) : artifacts.length === 0 ? (
        <EmptyState
          title="No artifacts match filter criteria"
          description="Try clearing search or upload a new build output to register it in the vault."
          action={{ label: "Upload Artifact", onClick: () => setUploadModalOpen(true) }}
        />
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Artifact</th>
                  <th className="py-3 px-4 font-semibold">Version</th>
                  <th className="py-3 px-4 font-semibold">Project</th>
                  <th className="py-3 px-4 font-semibold">Format</th>
                  <th className="py-3 px-4 font-semibold">Size</th>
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
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-cyan-400 shrink-0" />
                        <div>
                          <span className="font-semibold text-slate-200 group-hover:text-cyan-400 transition-colors">
                            {a.name}
                          </span>
                          <span className="block text-[11px] text-slate-500 font-mono truncate max-w-xs">
                            {a.file_name}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-cyan-400">
                      v{a.version}
                    </td>
                    <td className="py-3 px-4 text-slate-300 font-medium">
                      {a.project_name || 'N/A'}
                    </td>
                    <td className="py-3 px-4 font-mono uppercase text-slate-400">
                      {a.file_type}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {formatBytes(a.file_size)}
                    </td>
                    <td className="py-3 px-4">
                      <HashDisplay hash={a.sha256} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={a.verification_status} type="verification" />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={a.release_stage} type="stage" />
                    </td>
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => handleQuickVerify(a, e)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-cyan-400 transition-colors"
                          title="Verify stored bitstream against recorded SHA-256"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={api.getDownloadUrl(a.id)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-400 transition-colors"
                          title="Download binary artifact"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={(e) => handleArchive(a, e)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-400 transition-colors"
                          title={a.is_archived ? "Restore from archive" : "Archive artifact"}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(a, e)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-400 transition-colors"
                          title="Delete artifact"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      <UploadArtifactModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onSuccess={fetchArtifacts}
      />
    </div>
  );
};
