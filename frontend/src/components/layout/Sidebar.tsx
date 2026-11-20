import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, FolderGit2, Package, GitCommit,
  CheckCircle, ShieldAlert, FileCode2, Rocket,
  History, HardDrive, Settings, ChevronLeft, ChevronRight,
  ShieldCheck, Terminal
} from 'lucide-react';
import { User } from '../../types';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  currentUser: User | null;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle, currentUser }) => {
  const navItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard },
    { label: 'Projects', to: '/projects', icon: FolderGit2 },
    { label: 'Artifact Registry', to: '/artifacts', icon: Package },
    { label: 'Builds', to: '/builds', icon: GitCommit },
    { label: 'Integrity Verification', to: '/integrity', icon: CheckCircle },
    { label: 'Security Center', to: '/security', icon: ShieldAlert },
    { label: 'SBOM Explorer', to: '/sbom', icon: FileCode2 },
    { label: 'Releases', to: '/releases', icon: Rocket },
    { label: 'Audit Logs', to: '/audit', icon: History },
    { label: 'Storage', to: '/storage', icon: HardDrive },
    { label: 'Settings', to: '/settings', icon: Settings },
  ];

  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-40 bg-sidebar border-r border-border transition-all duration-300 flex flex-col ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-border">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-sm tracking-wide text-white">BuildVault</span>
              <span className="text-[10px] text-slate-400 font-mono tracking-tighter">ARTIFACT INTEGRITY</span>
            </div>
          )}
        </div>
        <button
          onClick={onToggle}
          className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`
              }
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* System Status / User Footer */}
      <div className="p-3 border-t border-border">
        {!collapsed ? (
          <div className="bg-slate-900/80 rounded-lg p-2.5 border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-medium text-slate-300 truncate">
                  {currentUser?.username || 'Local Operator'}
                </span>
                <span className="text-[10px] text-cyan-400 uppercase font-mono tracking-wider">
                  {currentUser?.role || 'developer'}
                </span>
              </div>
            </div>
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
          </div>
        ) : (
          <div className="flex justify-center">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" title="Engine Active" />
          </div>
        )}
      </div>
    </aside>
  );
};
