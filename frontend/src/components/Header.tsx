import React from 'react';
import { Activity, Database, Info, Sun, Moon } from 'lucide-react';

interface HeaderProps {
  onLoadSample: () => void;
  isLoading: boolean;
  hasData: boolean;
  onReset: () => void;
  onOpenDocModal: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onLoadSample,
  isLoading,
  hasData,
  onReset,
  onOpenDocModal,
  theme,
  onToggleTheme
}) => {
  return (
    <header className="border-b border-[var(--border-color)] bg-[var(--bg-header)] backdrop-blur-md sticky top-0 z-40 px-6 py-3.5 transition-colors duration-200">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--text-main)] tracking-tight">PyFrair Studio</h1>
            </div>
            <p className="text-xs text-[var(--text-muted)] font-medium">
              Predation Functional Response Analysis & Maximum Likelihood Estimation
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Theme Toggle Button */}
          <button
            onClick={onToggleTheme}
            aria-label="Toggle Theme"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-color)] hover:border-indigo-500/40 transition-all cursor-pointer shadow-sm"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-600" />
                <span className="hidden sm:inline font-bold">Dark Mode</span>
              </>
            )}
          </button>

          {/* Load Demo */}
          <button
            onClick={onLoadSample}
            disabled={isLoading}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/20 hover:border-emerald-500 transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Load Demo (CombinedData.csv)</span>
          </button>

          {hasData && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-color)] hover:border-indigo-500/40 transition-all cursor-pointer"
            >
              <span>Change Dataset</span>
            </button>
          )}

          <button
            onClick={onOpenDocModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/20 transition-all cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Equations & Models</span>
          </button>
        </div>
      </div>
    </header>
  );
};
