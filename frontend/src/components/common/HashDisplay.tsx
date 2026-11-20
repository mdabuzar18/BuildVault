import React, { useState } from 'react';
import { Copy, Check, Eye } from 'lucide-react';

interface HashDisplayProps {
  hash: string;
  truncate?: boolean;
  className?: string;
}

export const HashDisplay: React.FC<HashDisplayProps> = ({ hash, truncate = true, className = '' }) => {
  const [copied, setCopied] = useState(false);
  const [showFull, setShowFull] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const displayHash = truncate && hash.length > 16
    ? `${hash.substring(0, 8)}...${hash.substring(hash.length - 8)}`
    : hash;

  return (
    <div className={`inline-flex items-center gap-1.5 font-mono text-xs text-slate-300 bg-slate-900/80 px-2 py-1 rounded border border-slate-800 ${className}`}>
      <span title={hash}>{displayHash}</span>
      <button
        onClick={handleCopy}
        title="Copy full SHA-256 fingerprint"
        className="text-slate-400 hover:text-cyan-400 transition-colors p-0.5"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
      {truncate && hash.length > 16 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowFull(!showFull);
          }}
          title="Toggle full fingerprint"
          className="text-slate-400 hover:text-cyan-400 transition-colors p-0.5"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      )}

      {showFull && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-xl w-full p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-200 mb-2">SHA-256 Bitstream Fingerprint</h3>
            <p className="text-xs text-slate-400 mb-4">
              Cryptographically computed bitstream hash for build artifact verification and tamper detection.
            </p>
            <div className="bg-slate-950 p-3 rounded font-mono text-sm text-cyan-400 border border-slate-800 break-all select-all">
              {hash}
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button
                onClick={handleCopy}
                className="px-4 py-1.5 rounded text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied to Clipboard' : 'Copy Full Fingerprint'}
              </button>
              <button
                onClick={() => setShowFull(false)}
                className="px-4 py-1.5 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
