import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitCommit, GitBranch, Search, Filter, Calendar,
  Terminal, Package, ExternalLink, ArrowRight
} from 'lucide-react';
import { api } from '../services/api';
import { Build, Project } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';

export const BuildsPage: React.FC = () => {
  const navigate = useNavigate();
  const [builds, setBuilds] = useState<Build[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState('');
  const [search, setSearch] = useState('');

  const fetchBuilds = async () => {
    try {
      setLoading(true);
      const [blds, projs] = await Promise.all([
        api.getBuilds(selectedProject || undefined),
        api.getProjects(),
      ]);
      setBuilds(blds);
      setProjects(projs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuilds();
  }, [selectedProject]);

  const filtered = builds.filter((b) =>
    b.pipeline_name.toLowerCase().includes(search.toLowerCase()) ||
    b.commit_sha.toLowerCase().includes(search.toLowerCase()) ||
    b.builder_identity.toLowerCase().includes(search.toLowerCase()) ||
    (b.project_name && b.project_name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">CI/CD Build History</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Automated pipeline execution records, runner identities, and provenance origin links.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-card border border-border rounded-xl p-4">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search builds by pipeline, commit SHA, runner or project..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <select
          value={selectedProject}
          onChange={(e) => setSelectedProject(e.target.value)}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 w-full sm:w-64"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Builds Table */}
      {loading ? (
        <LoadingSpinner message="Loading CI build history..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No builds recorded"
          description="Builds will appear here automatically when submitted from your GitHub Actions self-hosted runner or CI pipeline."
        />
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Build #</th>
                  <th className="py-3 px-4 font-semibold">Project</th>
                  <th className="py-3 px-4 font-semibold">Pipeline</th>
                  <th className="py-3 px-4 font-semibold">Commit SHA</th>
                  <th className="py-3 px-4 font-semibold">Branch</th>
                  <th className="py-3 px-4 font-semibold">CI Provider / Runner</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Started At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filtered.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => navigate(`/builds/${b.id}`)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                      #{b.build_number}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-200 group-hover:text-cyan-400 transition-colors">
                      {b.project_name || 'N/A'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {b.pipeline_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {b.commit_sha ? b.commit_sha.substring(0, 8) : 'N/A'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="w-3 h-3 text-slate-500" />
                        {b.branch}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div className="flex flex-col">
                        <span className="font-semibold text-[11px] text-slate-300 capitalize">{b.ci_provider.replace('_', ' ')}</span>
                        <span className="text-[10px] font-mono text-slate-500">{b.builder_identity}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={b.status} type="build" />
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {new Date(b.started_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
