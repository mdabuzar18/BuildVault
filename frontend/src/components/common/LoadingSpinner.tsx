import React from 'react';

export const LoadingSpinner: React.FC<{ message?: string }> = ({ message = 'Loading BuildVault data...' }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
      <div className="w-8 h-8 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
      <span className="text-xs font-medium text-slate-400">{message}</span>
    </div>
  );
};
