import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Clock, ShieldCheck, Box } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  type?: 'verification' | 'stage' | 'severity' | 'build';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, type = 'verification' }) => {
  const s = status.toLowerCase();

  if (type === 'verification') {
    if (s === 'verified') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          Verified
        </span>
      );
    }
    if (s === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
          <XCircle className="w-3.5 h-3.5 text-rose-400" />
          Integrity Mismatch
        </span>
      );
    }
    if (s === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          Missing / Error
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
        <Clock className="w-3.5 h-3.5" />
        Pending
      </span>
    );
  }

  if (type === 'stage') {
    if (s === 'production') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700/50">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          Production
        </span>
      );
    }
    if (s === 'staging') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-cyan-950 text-cyan-300 border border-cyan-700/50">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
          Staging
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
        Development
      </span>
    );
  }

  if (type === 'severity') {
    if (s === 'critical') {
      return (
        <span className="px-2 py-0.5 rounded text-xs font-bold bg-rose-600/20 text-rose-400 border border-rose-500/30">
          CRITICAL
        </span>
      );
    }
    if (s === 'high') {
      return (
        <span className="px-2 py-0.5 rounded text-xs font-bold bg-orange-600/20 text-orange-400 border border-orange-500/30">
          HIGH
        </span>
      );
    }
    if (s === 'medium') {
      return (
        <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-600/20 text-amber-400 border border-amber-500/30">
          MEDIUM
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-xs font-bold bg-blue-600/20 text-blue-400 border border-blue-500/30">
        LOW
      </span>
    );
  }

  // Build status
  if (s === 'success') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400">
        <CheckCircle2 className="w-3 h-3" /> Success
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-rose-500/10 text-rose-400">
      <XCircle className="w-3 h-3" /> Failed
    </span>
  );
};
