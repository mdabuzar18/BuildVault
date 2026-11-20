import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Package, FolderGit2, CheckCircle2, ShieldAlert,
  FileCode2, Rocket, History, HardDrive, Settings, ArrowRight,
  Plus, Terminal
} from 'lucide-react';
import { api } from '../../services/api';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onOpenUpload,
}) => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
      api.getArtifacts().then(setArtifacts).catch(console.error);
    }
  }, [isOpen]);

  const staticActions = [
    { id: 'dash', label: 'Go to Overview Dashboard', icon: Search, action: () => navigate('/') },
    { id: 'projects', label: 'Go to Projects', icon: FolderGit2, action: () => navigate('/projects') },
    { id: 'artifacts', label: 'Go to Artifact Registry', icon: Package, action: () => navigate('/artifacts') },
    { id: 'integrity', label: 'Go to Integrity Verification & Tamper Test', icon: CheckCircle2, action: () => navigate('/integrity') },
    { id: 'security', label: 'Go to Security Center (CVE Vulnerabilities)', icon: ShieldAlert, action: () => navigate('/security') },
    { id: 'sbom', label: 'Go to SBOM Explorer', icon: FileCode2, action: () => navigate('/sbom') },
    { id: 'releases', label: 'Go to Release Lifecycle Matrix', icon: Rocket, action: () => navigate('/releases') },
    { id: 'audit', label: 'Go to Audit Logs Stream', icon: History, action: () => navigate('/audit') },
    { id: 'storage', label: 'Go to Storage Management', icon: HardDrive, action: () => navigate('/storage') },
    { id: 'settings', label: 'Go to Settings & Documentation', icon: Settings, action: () => navigate('/settings') },
    {
      id: 'upload',
      label: 'Quick Action: Upload & Register Artifact',
      icon: Plus,
      action: () => {
        onClose();
        onOpenUpload();
      },
    },
  ];

  // Dynamic artifact search items
  const dynamicArtifacts = artifacts.map((a) => ({
    id: `art-${a.id}`,
    label: `Artifact: ${a.name} v${a.version} (${a.file_type.toUpperCase()})`,
    icon: Package,
    action: () => navigate(`/artifacts/${a.id}`),
  }));

  const allItems = [...staticActions, ...dynamicArtifacts];
  const filteredItems = query.trim()
    ? allItems.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()))
    : staticActions;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-card border border-border rounded-xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col animate-fade-in"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, search artifacts, or jump to page..."
            className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 font-mono">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No matching commands or artifacts.</p>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {isSelected && <ArrowRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-border bg-slate-900/60 flex items-center justify-between text-[11px] text-slate-500 font-mono">
          <span>Navigate with ↑ / ↓</span>
          <span>Select with ↵ Enter</span>
        </div>
      </div>
    </div>
  );
};
