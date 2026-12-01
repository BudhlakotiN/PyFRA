import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { Table, Play, CheckCircle2, AlertCircle, Info, Filter, Search } from 'lucide-react';
import { BasicDescriptiveResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageDescriptiveProps {
  data?: BasicDescriptiveResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

export const PageDescriptive: React.FC<PageDescriptiveProps> = ({
  data,
  uploadData,
  analysis,
  onAnalysisUpdated,
  theme = 'dark'
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  const handleRunDescriptive = async () => {
    if (!uploadData?.raw_data) {
      setError("Please upload a dataset first.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<BasicDescriptiveResponse>('/api/analysis/descriptive', {
        data: uploadData.raw_data,
        density_col: uploadData.detection.density_col || 'density',
        eaten_col: uploadData.detection.eaten_col || 'eaten',
        alive_col: uploadData.detection.alive_col || 'alive',
        class_col: uploadData.detection.class_col || null,
        time_T: 1.0
      });
      onAnalysisUpdated({ basic_descriptive: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Descriptive Statistics.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.basic_descriptive;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <Table className="w-4 h-4" />
                <span>Exploratory Data Analysis & Quality Audit</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Basic Statistical Descriptive Analyses & Balance Audit
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Computes central tendency (Mean, Median), dispersion (SD, SE, IQR, Range), experimental totals, and cross-tabulation replicate balance audits.
              </p>
            </div>
            <button
              onClick={handleRunDescriptive}
              disabled={isRunning || !uploadData}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Calculating...' : 'Run Descriptive Analysis'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="glass-card rounded-2xl p-4 border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-500 text-xs">
            {error}
          </div>
        )}

        <div className="glass-card rounded-2xl p-8 border border-[var(--border-color)] text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-amber-800 dark:text-amber-500 mx-auto" />
          <h3 className="text-sm font-bold text-[var(--text-main)]">
            Upload a dataset to generate basic descriptive tables and distributions.
          </h3>
        </div>
      </div>
    );
  }

  // Boxplot Traces for each class
  const boxplotTraces: any[] = [];
  const classes = currentData.classes || [];

  if (analysis?.plot_data.raw_points) {
    classes.forEach((cls, idx) => {
      const raw = analysis.plot_data.raw_points[cls];
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      if (raw) {
        boxplotTraces.push({
          x: raw.density.map(d => `N₀=${d}`),
          y: raw.eaten,
          type: 'box',
          name: `Group ${cls}`,
          marker: { color },
          boxpoints: 'all',
          jitter: 0.3,
          pointpos: -1.8
        });
      }
    });
  }

  // Filter summary rows
  const filteredRows = currentData.summary_table.filter(r => {
    const matchClass = selectedClass === 'All' || r.class === selectedClass;
    const matchSearch = searchTerm === '' ||
      r.class.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.density.toString().includes(searchTerm);
    return matchClass && matchSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <Table className="w-4 h-4" />
              <span>Exploratory Data Analysis & Quality Audit</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Basic Statistical Descriptive Analyses & Balance Audit
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Central tendency and dispersion metrics stratified across experimental density levels and treatments.
            </p>
          </div>
          <button
            onClick={handleRunDescriptive}
            disabled={isRunning}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Re-running...' : 'Re-run Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total Prey Offered</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {currentData.total_offered.toLocaleString()}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Total experimental trials: {currentData.total_observations}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total Prey Eaten</span>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-500 mt-2 font-mono">
            {currentData.total_eaten.toLocaleString()}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Survived: {currentData.total_alive.toLocaleString()}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Global Consumption Ratio</span>
          <div className="text-2xl font-black text-purple-700 dark:text-purple-500 mt-2 font-mono">
            {(currentData.global_consumption_ratio * 100).toFixed(1)}%
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Overall ratio ∑Nₑ / ∑N₀
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Experimental Balance</span>
          <div className="flex items-center gap-2 mt-2">
            {currentData.is_balanced ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            ) : (
              <Info className="w-5 h-5 text-amber-800 dark:text-amber-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {currentData.is_balanced ? 'Balanced Design' : 'Unbalanced Design'}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            {currentData.min_replicates} - {currentData.max_replicates} replicates per cell
          </span>
        </div>
      </div>

      {/* Balance Summary Callout */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Design Audit: </strong>
          <span>{currentData.balance_summary}</span>
        </div>
      </div>

      {/* Replicate Frequency Cross-Tabulation Matrix */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Cross-Tabulation Replicate Grid (n per treatment × density)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Treatment / Group</th>
                {currentData.densities.map(d => (
                  <th key={d} className="py-2.5 px-3 text-center">N₀ = {d}</th>
                ))}
                <th className="py-2.5 px-3 text-right">Total (n)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {classes.map(c => {
                const rowObj = currentData.replicate_matrix[c] || {};
                const totalN = Object.values(rowObj).reduce((a, b) => a + b, 0);
                return (
                  <tr key={c}>
                    <td className="py-3 px-3 font-bold text-[var(--text-main)]">{c}</td>
                    {currentData.densities.map(d => (
                      <td key={d} className="py-3 px-3 text-center font-mono font-semibold">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                          rowObj[String(d)] === currentData.max_replicates
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-400 font-bold'
                        }`}>
                          {rowObj[String(d)] || 0}
                        </span>
                      </td>
                    ))}
                    <td className="py-3 px-3 text-right font-mono font-bold text-indigo-700 dark:text-indigo-400">{totalN}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Stratified Summary Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[var(--text-main)]">Central Tendency & Dispersion Table</h3>
          <div className="flex items-center gap-3">
            {classes.length > 1 && (
              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-2.5 py-1 text-xs text-[var(--text-main)] font-semibold"
                >
                  <option value="All">All Groups</option>
                  {classes.map(c => (
                    <option key={c} value={c}>Group {c}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-2.5 py-1 text-xs text-[var(--text-main)]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Search density or group..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent outline-none text-xs w-36"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Group</th>
                <th className="py-2.5 px-3">Prey Density (N₀)</th>
                <th className="py-2.5 px-3">Replicates (n)</th>
                <th className="py-2.5 px-3">Mean Eaten (N̄ₑ)</th>
                <th className="py-2.5 px-3">Std. Error (SE)</th>
                <th className="py-2.5 px-3">Median</th>
                <th className="py-2.5 px-3">IQR (Q3 - Q1)</th>
                <th className="py-2.5 px-3">Min - Max</th>
                <th className="py-2.5 px-3">Prop. Eaten (P̄)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {filteredRows.map((r, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{r.class}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">{r.density}</td>
                  <td className="py-2.5 px-3 font-mono">{r.replicates}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold">{r.mean_eaten.toFixed(2)}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">±{r.se_eaten.toFixed(2)}</td>
                  <td className="py-2.5 px-3 font-mono">{r.median_eaten.toFixed(1)}</td>
                  <td className="py-2.5 px-3 font-mono">{r.iqr_eaten.toFixed(1)}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">[{r.min_eaten}, {r.max_eaten}]</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {(r.mean_prop_eaten * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPH: Consumption Distribution Boxplots */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
            <Table className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span>Prey Consumption Dispersion & Quartiles (Boxplots with Jittered Observations)</span>
          </h3>
          <span className="text-xs text-[var(--text-muted)] font-mono">
            Shows median, IQR (Q3 - Q1), and raw observations
          </span>
        </div>
        <div className="w-full">
          <Plot
            data={boxplotTraces}
            layout={{
              autosize: true,
              height: 440,
              boxmode: 'group',
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Initial Prey Density (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Prey Consumed (Nₑ)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.22, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

