import React, { useState } from 'react';
import { Database, Filter, Layers, PieChart, Table as TableIcon } from 'lucide-react';
import { AnalysisResponse, UploadResponse } from '../types';

interface OverviewTabProps {
  analysis: AnalysisResponse;
  uploadData: UploadResponse;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ analysis }) => {
  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const rawPoints = analysis.plot_data.raw_points;
  const classes = analysis.classes;

  // Flattened data for table
  const allRows: Array<{ class: string; density: number; eaten: number; alive: number; prop_eaten: number }> = [];
  Object.keys(rawPoints).forEach((cls) => {
    const p = rawPoints[cls];
    for (let i = 0; i < p.density.length; i++) {
      allRows.push({
        class: cls,
        density: p.density[i],
        eaten: p.eaten[i],
        alive: p.alive[i],
        prop_eaten: p.prop_eaten[i]
      });
    }
  });

  const filteredRows = allRows.filter((r) => {
    const matchClass = selectedClass === 'All' || r.class === selectedClass;
    const matchSearch =
      r.class.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.density.toString().includes(searchTerm) ||
      r.eaten.toString().includes(searchTerm);
    return matchClass && matchSearch;
  });

  const totalEaten = allRows.reduce((acc, r) => acc + r.eaten, 0);
  const totalDensity = allRows.reduce((acc, r) => acc + r.density, 0);
  const avgPredationRate = totalDensity > 0 ? (totalEaten / totalDensity) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Observations</span>
            <Database className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--text-main)]">{analysis.total_observations}</div>
          <span className="text-xs text-[var(--text-muted)] mt-1 block">Data rows in analysis</span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Classes / Treatments</span>
            <Layers className="w-4 h-4 text-purple-700 dark:text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--text-main)]">{classes.length}</div>
          <span className="text-xs text-purple-700 dark:text-purple-300 font-semibold mt-1 block">{classes.join(', ')}</span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Prey Tested</span>
            <TableIcon className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--text-main)]">{totalDensity.toLocaleString()}</div>
          <span className="text-xs text-[var(--text-muted)] mt-1 block">Total initial density (N₀)</span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Mean Predation Rate</span>
            <PieChart className="w-4 h-4 text-rose-700 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--text-main)]">{avgPredationRate.toFixed(1)}%</div>
          <span className="text-xs text-rose-700 dark:text-rose-300 font-semibold mt-1 block">{totalEaten} total prey consumed</span>
        </div>
      </div>

      {/* Filter & Data Table */}
      <div className="glass-card rounded-2xl border border-[var(--border-color)] p-5 shadow-xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-4 pb-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <TableIcon className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <h3 className="font-bold text-[var(--text-main)] text-sm">Raw Experimental Observations</h3>
            <span className="text-xs text-[var(--text-muted)]">({filteredRows.length} of {allRows.length} displayed)</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Class filter */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-main)] font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
              >
                <option value="All">All Classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>Class: {c}</option>
                ))}
              </select>
            </div>

            {/* Search */}
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-main)] rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500 w-full sm:w-40"
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-left text-xs text-[var(--text-main)]">
            <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] uppercase tracking-wider text-[11px] sticky top-0 font-bold border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Stage / Group</th>
                <th className="px-4 py-3">Prey Density (N₀)</th>
                <th className="px-4 py-3">Prey Eaten (Nₑ)</th>
                <th className="px-4 py-3">Prey Alive</th>
                <th className="px-4 py-3">Proportion Eaten (Nₑ/N₀)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredRows.slice(0, 100).map((r, idx) => (
                <tr key={idx} className="hover:bg-[var(--table-row-hover)] transition-colors">
                  <td className="px-4 py-2.5 text-[var(--text-subtle)]">{idx + 1}</td>
                  <td className="px-4 py-2.5 font-bold text-[var(--text-main)]">{r.class}</td>
                  <td className="px-4 py-2.5 font-mono">{r.density}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">{r.eaten}</td>
                  <td className="px-4 py-2.5 font-mono text-[var(--text-muted)]">{r.alive}</td>
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-indigo-700 dark:text-indigo-300 font-mono font-bold text-[11px] border border-[var(--border-subtle)]">
                      {(r.prop_eaten * 100).toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredRows.length > 100 && (
            <div className="text-center py-2 text-xs text-[var(--text-muted)] border-t border-[var(--border-color)]">
              Showing first 100 records
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
