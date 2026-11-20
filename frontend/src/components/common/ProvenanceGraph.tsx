import React, { useState } from 'react';
import {
  GitCommit, Terminal, HardDrive, CheckCircle2,
  ShieldCheck, ShieldAlert, Rocket, ArrowRight,
  Package, ExternalLink, Info
} from 'lucide-react';
import { Provenance, ArtifactDetail } from '../../types';

interface ProvenanceGraphProps {
  artifact: ArtifactDetail;
}

export const ProvenanceGraph: React.FC<ProvenanceGraphProps> = ({ artifact }) => {
  const [activeNode, setActiveNode] = useState<string | null>(null);

  const prov = artifact.provenance;
  const isVerified = artifact.verification_status === 'verified';
  const hasSbom = artifact.sboms && artifact.sboms.length > 0;
  const scans = artifact.scans || [];
  const latestScan = scans.length > 0 ? scans[0] : null;

  const nodes = [
    {
      id: 'source',
      title: 'Source Code',
      subtitle: prov ? `${prov.branch} (${prov.commit_sha ? prov.commit_sha.substring(0, 7) : 'head'})` : 'Git Repo',
      icon: GitCommit,
      status: prov?.commit_sha ? 'verified' : 'neutral',
      details: {
        'Repository': prov?.repository_url || 'N/A',
        'Commit SHA': prov?.commit_sha || 'N/A',
        'Branch': prov?.branch || 'main',
        'Tag': prov?.tag || 'none',
      },
    },
    {
      id: 'ci',
      title: 'CI Runner',
      subtitle: prov?.builder_identity || artifact.ci_source,
      icon: Terminal,
      status: prov?.is_ci_verified ? 'verified' : 'neutral',
      details: {
        'CI Workflow': prov?.ci_workflow || 'pipeline',
        'CI Provider': prov?.ci_provider || 'local',
        'Builder Identity': prov?.builder_identity || 'runner',
        'Scoped Token Verified': prov?.is_ci_verified ? 'YES' : 'NO',
      },
    },
    {
      id: 'storage',
      title: 'Vault Storage',
      subtitle: `${artifact.file_name}`,
      icon: HardDrive,
      status: 'verified',
      details: {
        'Storage Mode': 'Local Filesystem Vault',
        'File Format': artifact.file_type.toUpperCase(),
        'File Size': `${(artifact.file_size / 1024).toFixed(1)} KB`,
        'Physical Path': 'storage/artifacts/' + artifact.file_name,
      },
    },
    {
      id: 'sha256',
      title: 'SHA-256 Engine',
      subtitle: isVerified ? 'Bitstream Match' : 'Mismatch',
      icon: CheckCircle2,
      status: isVerified ? 'verified' : 'failed',
      details: {
        'Registered Fingerprint': artifact.sha256,
        'Bitstream Recalculation': isVerified ? 'MATCH (100% Bit-Exact)' : 'MISMATCH / TAMPERED',
        'Status': artifact.verification_status.toUpperCase(),
      },
    },
    {
      id: 'security',
      title: 'Security & SBOM',
      subtitle: latestScan ? `${latestScan.critical_count} Crit, ${latestScan.high_count} High` : (hasSbom ? 'SBOM Attached' : 'Pending Scan'),
      icon: ShieldAlert,
      status: latestScan && latestScan.critical_count === 0 ? 'verified' : (latestScan ? 'failed' : 'neutral'),
      details: {
        'SBOM Spec': hasSbom ? `CycloneDX v${artifact.sboms[0].version}` : 'Not Generated',
        'Packages Cataloged': hasSbom ? `${artifact.sboms[0].component_count} components` : '0',
        'Critical CVEs': latestScan ? `${latestScan.critical_count}` : '0',
        'High CVEs': latestScan ? `${latestScan.high_count}` : '0',
      },
    },
    {
      id: 'release',
      title: 'Release Gate',
      subtitle: artifact.release_stage.toUpperCase(),
      icon: Rocket,
      status: artifact.release_stage === 'production' ? 'verified' : 'neutral',
      details: {
        'Active Stage': artifact.release_stage.toUpperCase(),
        'Promotion Invariant': 'Exact Identical Binary Promoted',
        'Policy Enforced': 'Backend Gate Check Active',
      },
    },
  ];

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Visual Supply Chain & Provenance DAG</h2>
          <p className="text-xs text-slate-400">Interactive end-to-end trace from source commit to production deployment.</p>
        </div>
        <span className="text-[11px] font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
          Click node to inspect
        </span>
      </div>

      {/* DAG Node Flow */}
      <div className="overflow-x-auto py-3">
        <div className="flex items-center justify-between min-w-[700px] gap-2">
          {nodes.map((n, idx) => {
            const Icon = n.icon;
            const isSelected = activeNode === n.id;
            const statusColors = {
              verified: 'border-emerald-500/50 bg-emerald-950/20 text-emerald-400',
              failed: 'border-rose-500/50 bg-rose-950/20 text-rose-400',
              neutral: 'border-slate-700 bg-slate-900/60 text-slate-300',
            };

            return (
              <React.Fragment key={n.id}>
                <div
                  onClick={() => setActiveNode(isSelected ? null : n.id)}
                  className={`flex-1 p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-cyan-500 border-cyan-400 bg-slate-900 shadow-lg shadow-cyan-500/10'
                      : statusColors[n.status as keyof typeof statusColors]
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="font-semibold text-xs text-white truncate">{n.title}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 truncate block">
                    {n.subtitle}
                  </span>
                </div>

                {idx < nodes.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-slate-600 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Node Inspector Drawer */}
      {activeNode && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 animate-fade-in text-xs space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-cyan-400">
              {nodes.find(n => n.id === activeNode)?.title} Metadata
            </span>
            <button
              onClick={() => setActiveNode(null)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {Object.entries(nodes.find(n => n.id === activeNode)?.details || {}).map(([k, v]) => (
              <div key={k}>
                <span className="text-[10px] font-mono text-slate-400 uppercase block">{k}</span>
                <span className="font-mono text-slate-200 text-xs break-all">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
