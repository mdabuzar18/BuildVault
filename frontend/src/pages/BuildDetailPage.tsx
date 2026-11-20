import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  GitCommit, GitBranch, ArrowLeft, Terminal,
  Package, CheckCircle2, Clock, Calendar, ExternalLink
} from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/common/StatusBadge';
import { HashDisplay } from '../components/common/HashDisplay';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const BuildDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [build, setBuild] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      api.getBuild(id).then(setBuild).catch(console.error).finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) return <LoadingSpinner message="Querying build execution record..." />;
  if (!build) return <div className="text-rose-400">Build not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <button
          onClick={() => navigate('/builds')}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Builds</span>
        </button>
      </div>

      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-950/60 border border-emerald-800/40 flex items-center justify-center text-emerald-400">
              <GitCommit className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white tracking-tight">
                  Build #{build.build_number}
                </h1>
                <span className="text-xs font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
                  {build.pipeline_name}
                </span>
                <StatusBadge status={build.status} type="build" />
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Project: <span className="text-slate-200 font-semibold">{build.project_name}</span> • Runner: {build.builder_identity}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-4 border-t border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block mb-0.5">Commit SHA</span>
            <span className="font-mono text-cyan-400">{build.commit_sha || 'N/A'}</span>
          </div>
          <div>
            <span className="text-slate-500 block mb-0.5">Branch / Tag</span>
            <span className="font-mono text-slate-200">{build.branch} {build.tag && `(${build.tag})`}</span>
          </div>
          <div>
            <span className="text-slate-500 block mb-0.5">CI Provider</span>
            <span className="capitalize text-slate-200">{build.ci_provider.replace('_', ' ')}</span>
          </div>
          <div>
            <span className="text-slate-500 block mb-0.5">Execution Time</span>
            <span className="text-slate-200">{new Date(build.started_at).toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Generated Artifacts */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-white">Generated Artifacts ({build.artifacts?.length || 0})</h2>
        </div>
        {(!build.artifacts || build.artifacts.length === 0) ? (
          <p className="text-xs text-slate-500 p-8 text-center">No artifacts linked to this build.</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {build.artifacts.map((a: any) => (
              <div
                key={a.id}
                onClick={() => navigate(`/artifacts/${a.id}`)}
                className="p-4 hover:bg-slate-800/40 cursor-pointer flex items-center justify-between text-xs transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Package className="w-5 h-5 text-cyan-400" />
                  <div>
                    <span className="font-semibold text-white">{a.name} v{a.version}</span>
                    <span className="block font-mono text-[11px] text-slate-400">{a.file_name}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <HashDisplay hash={a.sha256} />
                  <StatusBadge status={a.verification_status} type="verification" />
                  <StatusBadge status={a.release_stage} type="stage" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Raw CI Metadata Inspector */}
      {build.raw_metadata && Object.keys(build.raw_metadata).length > 0 && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-semibold text-white">CI Pipeline Metadata Payload</h3>
          <pre className="bg-slate-950 p-4 rounded-lg font-mono text-xs text-slate-300 border border-slate-800 overflow-x-auto">
            {JSON.stringify(build.raw_metadata, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
