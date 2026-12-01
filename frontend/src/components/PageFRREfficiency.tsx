import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { Award, Play, AlertCircle, Info, Zap, BarChart2 } from 'lucide-react';
import { FRRResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageFRREfficiencyProps {
  data?: FRRResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#34d399', '#fb7185', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#065f46', '#9f1239', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

export const PageFRREfficiency: React.FC<PageFRREfficiencyProps> = ({
  data,
  uploadData,
  analysis,
  onAnalysisUpdated,
  theme = 'dark'
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  const handleRunFRR = async () => {
    if (!analysis || !analysis.table2_parameters || analysis.table2_parameters.length === 0) {
      setError("Please run Table 2 Rogers II fitting first.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<FRRResponse>('/api/analysis/frr', {
        table2_params: analysis.table2_parameters
      });
      onAnalysisUpdated({ frr_analysis: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to calculate FRR Efficiency Index.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.frr_analysis;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <Award className="w-4 h-4" />
                <span>Predation Efficiency Ranking (Xue et al., 2025)</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Functional Response Ratio (FRR = a / Th) Efficiency Index
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Computes the standardized ratio of attack rate to handling time (<em>FRR = a / T<sub>h</sub></em>) to deliver an overall biocontrol efficiency ranking across species or temperature treatments.
              </p>
            </div>
            <button
              onClick={handleRunFRR}
              disabled={isRunning || !analysis?.table2_parameters}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Computing FRR...' : 'Run FRR Analysis'}</span>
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
            Run Table 2 parameter fitting to compute FRR efficiency indices.
          </h3>
        </div>
      </div>
    );
  }

  const ranking = currentData.ranking_table || [];

  // Plot 1: Ranking Bar Chart with error bars
  const traceBars = {
    x: ranking.map(r => r.class),
    y: ranking.map(r => r.frr),
    type: 'bar',
    name: 'FRR (a / Th)',
    error_y: {
      type: 'data',
      array: ranking.map(r => r.frr_se * 1.96),
      visible: true,
      color: isLight ? '#0f172a' : '#ffffff'
    },
    marker: {
      color: ranking.map((_, i) => CLASS_COLORS[i % CLASS_COLORS.length]),
      opacity: 0.85
    }
  };

  // Plot 2: 2D Predation Parameter Space (a vs 1/Th)
  const traceScatter = {
    x: ranking.map(r => r.a),
    y: ranking.map(r => 1.0 / (r.h > 0 ? r.h : 1.0)),
    mode: 'markers+text',
    type: 'scatter',
    text: ranking.map(r => `${r.class} (FRR=${r.frr.toFixed(1)})`),
    textposition: 'top center',
    marker: {
      size: ranking.map(r => Math.max(12, Math.min(26, r.frr * 1.2))),
      color: ranking.map((_, i) => CLASS_COLORS[i % CLASS_COLORS.length]),
      line: { color: isLight ? '#0f172a' : '#000000', width: 1.5 }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <Award className="w-4 h-4" />
              <span>Predation Efficiency Ranking (Xue et al., 2025)</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Functional Response Ratio (FRR = a / Th) Efficiency Index
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Higher FRR values indicate predators that rapidly discover prey (high <em>a</em>) and rapidly consume/process them (low <em>T<sub>h</sub></em>), representing optimal biocontrol performance.
            </p>
          </div>
          <button
            onClick={handleRunFRR}
            disabled={isRunning}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Re-running...' : 'Re-run Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Top Performing Group</span>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-500 mt-2 font-mono flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-800 dark:text-amber-400 shrink-0" />
            <span>{currentData.best_group}</span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Highest clearance and predation efficiency
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Peak FRR Efficiency Index</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {currentData.max_frr?.toFixed(2)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Units: a / Th (clearance speed index)
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Treatment Contrast</span>
          <div className="text-2xl font-black text-purple-700 dark:text-purple-500 mt-2 font-mono">
            {ranking.length > 1
              ? `${(ranking[0].frr / (ranking[ranking.length - 1].frr || 1)).toFixed(1)}×`
              : '1.0×'}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Ratio between highest & lowest efficiency
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Ecological Finding: </strong>
          <span>{currentData.interpretation}</span>
        </div>
      </div>

      {/* Comparative Ranking Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Standardized Predation Efficiency Ranking Matrix</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Rank</th>
                <th className="py-2.5 px-3">Treatment / Group</th>
                <th className="py-2.5 px-3">Attack Rate (a)</th>
                <th className="py-2.5 px-3">Handling Time (Th)</th>
                <th className="py-2.5 px-3">FRR (a / Th)</th>
                <th className="py-2.5 px-3">Std. Error (Delta Method)</th>
                <th className="py-2.5 px-3">95% Confidence Interval</th>
                <th className="py-2.5 px-3">Relative Efficiency %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {ranking.map((row) => (
                <tr key={row.rank}>
                  <td className="py-3 px-3 font-bold font-mono">
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                      row.rank === 1 ? 'bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-500/40' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}>
                      {row.rank}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-bold text-[var(--text-main)]">{row.class}</td>
                  <td className="py-3 px-3 font-mono">{row.a.toFixed(4)}</td>
                  <td className="py-3 px-3 font-mono">{row.h.toFixed(4)}</td>
                  <td className="py-3 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">{row.frr.toFixed(2)}</td>
                  <td className="py-3 px-3 font-mono">{row.frr_se.toFixed(2)}</td>
                  <td className="py-3 px-3 font-mono text-[var(--text-muted)]">
                    [{row.ci_lower.toFixed(2)}, {row.ci_upper.toFixed(2)}]
                  </td>
                  <td className="py-3 px-3 font-mono font-bold">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, row.relative_efficiency_pct))}%` }}
                        />
                      </div>
                      <span className="text-emerald-700 dark:text-emerald-400">{row.relative_efficiency_pct.toFixed(1)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPHS: Ranking Bar Chart & 2D Efficiency Space */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plot 1: Bar Chart */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Predation Efficiency Ranking (FRR with 95% CI)</span>
            </h3>
          </div>
          <Plot
            data={[traceBars]}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Treatment / Stage' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'FRR Efficiency Index (a / Th)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>

        {/* Plot 2: 2D Predation Parameter Space */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>2D Predation Space: Attack Rate (a) vs Feeding Speed (1/Th)</span>
            </h3>
          </div>
          <Plot
            data={[traceScatter]}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Attack Rate (a)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Feeding Capacity 1/Th (prey/day)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

