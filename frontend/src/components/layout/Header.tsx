import React, { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Search, Bell, LogOut, UploadCloud, RefreshCw,
  Shield, Check, ExternalLink, HardDrive
} from 'lucide-react';
import { User } from '../../types';
import { api } from '../../services/api';

interface HeaderProps {
  currentUser: User | null;
  onOpenUpload: () => void;
  onOpenPalette?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentUser, onOpenUpload, onOpenPalette }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isReseeding, setIsReseeding] = useState(false);
  const [reseedSuccess, setReseedSuccess] = useState(false);

  // Generate breadcrumbs from pathname
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = [
    { label: 'BuildVault', path: '/' },
    ...pathSegments.map((seg, idx) => {
      const fullPath = `/${pathSegments.slice(0, idx + 1).join('/')}`;
      const label = seg.charAt(0).toUpperCase() + seg.slice(1).replace('-', ' ');
      return { label, path: fullPath };
    }),
  ];

  const handleReseed = async () => {
    if (confirm('Reseed demo data? This will reset demo projects and sample artifacts.')) {
      setIsReseeding(true);
      try {
        await api.reseedDemoData();
        setReseedSuccess(true);
        setTimeout(() => setReseedSuccess(false), 3000);
        window.location.reload();
      } catch (err: any) {
        alert(`Reseed error: ${err.message}`);
      } finally {
        setIsReseeding(false);
      }
    }
  };

  const handleLogout = () => {
    api.logout();
  };

  return (
    <header className="h-16 bg-card/80 backdrop-blur-md border-b border-border sticky top-0 z-30 px-6 flex items-center justify-between">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-400">
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={crumb.path}>
              {idx > 0 && <span className="text-slate-600">/</span>}
              {isLast ? (
                <span className="text-slate-200 font-semibold">{crumb.label}</span>
              ) : (
                <Link to={crumb.path} className="hover:text-cyan-400 transition-colors">
                  {crumb.label}
                </Link>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Header Actions */}
      <div className="flex items-center gap-3">
        {/* Quick Search Palette Trigger */}
        <button
          onClick={onOpenPalette}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Quick search or command...</span>
          <kbd className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-mono">⌘K</kbd>
        </button>

        {/* Environment Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
          <span>Local Mac Compose</span>
        </div>

        {/* Reseed Demo Button */}
        {currentUser?.role === 'admin' && (
          <button
            onClick={handleReseed}
            disabled={isReseeding}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Reset & populate demo projects, artifacts, scans and releases"
          >
            {isReseeding ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
            ) : reseedSuccess ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">Seed Demo</span>
          </button>
        )}

        {/* Quick Upload Action */}
        <button
          onClick={onOpenUpload}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm shadow-cyan-600/30 transition-all"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Upload Artifact</span>
        </button>

        {/* User Info & Logout */}
        <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
          <div className="flex flex-col text-right hidden sm:flex">
            <span className="text-xs font-medium text-slate-200">{currentUser?.username || 'user'}</span>
            <span className="text-[10px] text-cyan-400 uppercase font-mono">{currentUser?.role || 'viewer'}</span>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
            title="Sign out of BuildVault"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
