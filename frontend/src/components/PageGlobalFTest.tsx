import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { GitCompare, Play, CheckCircle2, AlertCircle, Info, Layers } from 'lucide-react';
import { GlobalFTestResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageGlobalFTestProps {
  data?: GlobalFTestResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

export const PageGlobalFTest: React.FC<PageGlobalFTestProps> = ({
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

  const handleRunFTest = async () => {
    if (!uploadData || !uploadData.raw_data) {
      setError("Please upload a dataset first.");
      return;
    }
    const classCol = uploadData.detection.class_col;
    if (!classCol || classCol === "__all__") {
      setError("Global F-test requires a grouping factor (e.g. Temp or species) with multiple groups.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<GlobalFTestResponse>('/api/analysis/global-f-test', {
        data: uploadData.raw_data,
        density_col: uploadData.detection.density_col || 'density',
        eaten_col: uploadData.detection.eaten_col || 'eaten',
        alive_col: uploadData.detection.alive_col || 'alive',
        class_col: classCol,
        time_T: 1.0
      });
      onAnalysisUpdated({ global_f_test: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Global F-Test.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.global_f_test;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <GitCompare className="w-4 h-4" />
                <span>Multi-Group Hypothesis Testing (Xue et al., 2025)</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Global Extra Sum-of-Squares F-Test & Likelihood Ratio Test
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Instead of only 1-on-1 pairwise comparisons, this evaluates whether attack rates (<em>a</em>) or handling times (<em>T<sub>h</sub></em>) differ <strong>globally across all species or temperatures simultaneously</strong>.
              </p>
            </div>
            <button
              onClick={handleRunFTest}
              disabled={isRunning || !uploadData?.detection.class_col}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Fitting Models...' : 'Run Global F-Test'}</span>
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
            {currentData?.reason || "Grouping factor with ≥ 2 treatments required."}
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-lg mx-auto">
            Upload a dataset containing a factor column (such as <code>Temp</code> or <code>species</code>) with multiple levels, then click <strong>Run Global F-Test</strong>.
          </p>
        </div>
      </div>
    );
  }

  // Build Plot Traces: Empirical Points + Group Curves + Global Pooled Curve
  const traces: any[] = [];
  const classes = currentData.classes || [];

  if (analysis?.plot_data.raw_points) {
    classes.forEach((cls, idx) => {
      const raw = analysis.plot_data.raw_points[cls];
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      if (raw) {
        traces.push({
          x: raw.density,
          y: raw.eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed)`,
          marker: { color, size: 7.5, opacity: 0.75 }
        });
      }
    });
  }

  // Unpooled Group Curves
  if (currentData.plot_data?.unpooled_curves) {
    classes.forEach((cls, idx) => {
      const cCurve = currentData.plot_data?.unpooled_curves[cls];
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      if (cCurve) {
        traces.push({
          x: cCurve.x,
          y: cCurve.y,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Unpooled Fit)`,
          line: { color, width: 2.2 }
        });
      }
    });
  }

  // Pooled Curve (High Contrast Bold Dashed Line)
  if (currentData.plot_data?.pooled_curve) {
    traces.push({
      x: currentData.plot_data.pooled_curve.x,
      y: currentData.plot_data.pooled_curve.y,
      mode: 'lines',
      type: 'scatter',
      name: 'Global Pooled Curve (Shared)',
      line: {
        color: isLight ? '#0f172a' : '#ffffff',
        width: 4,
        dash: 'dash'
      }
    });
  }

  const fStat = currentData.f_test?.f_statistic ?? 0;
  const pValF = currentData.f_test?.p_value ?? 1;
  const isSig = currentData.f_test?.is_significant;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <GitCompare className="w-4 h-4" />
              <span>Multi-Group Hypothesis Testing (Xue et al., 2025)</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Global Extra Sum-of-Squares F-Test & Likelihood Ratio Test
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Fits a pooled model combining all {currentData.k_groups} treatment groups into one shared curve versus fitting separate unpooled curves.
            </p>
          </div>
          <button
            onClick={handleRunFTest}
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
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Global F-Statistic</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {fStat.toFixed(3)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            df = ({currentData.f_test?.df_num}, {currentData.f_test?.df_denom})
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">F-Test P-Value</span>
          <div className={`text-2xl font-black mt-2 font-mono ${pValF < 0.05 ? 'text-emerald-700 dark:text-emerald-500' : 'text-amber-800 dark:text-amber-500'}`}>
            {pValF < 0.0001 ? pValF.toExponential(3) : pValF.toFixed(4)}
          </div>
          <span className="text-[11px] font-semibold">
            {pValF < 0.05 ? 'Significant (P < 0.05)' : 'Not Significant'}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">LRT χ² (Deviance)</span>
          <div className="text-2xl font-black text-purple-700 dark:text-purple-500 mt-2 font-mono">
            {currentData.lrt?.chi2_stat !== undefined ? currentData.lrt.chi2_stat.toFixed(3) : '-'}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            P = {currentData.lrt?.p_value !== undefined ? (currentData.lrt.p_value < 0.0001 ? currentData.lrt.p_value.toExponential(2) : currentData.lrt.p_value.toFixed(4)) : '-'}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Decision Conclusion</span>
          <div className="flex items-center gap-2 mt-2">
            {isSig ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            ) : (
              <Info className="w-5 h-5 text-amber-800 dark:text-amber-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {isSig ? 'Reject Pooled Curve' : 'Accept Pooled Curve'}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            {isSig ? 'Groups differ significantly' : 'Uniform curve describes all'}
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Biological Conclusion: </strong>
          <span>{currentData.interpretation}</span>
        </div>
      </div>

      {/* Comparative Residual SS Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Model Comparison Table</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3">Parameters Fit</th>
                <th className="py-2.5 px-3">Residual SS</th>
                <th className="py-2.5 px-3">Degrees of Freedom</th>
                <th className="py-2.5 px-3">-2 Log L</th>
                <th className="py-2.5 px-3">F-statistic</th>
                <th className="py-2.5 px-3">P-value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              <tr>
                <td className="py-3 px-3 font-bold text-indigo-700 dark:text-indigo-400">Pooled Model (All groups combined)</td>
                <td className="py-3 px-3 font-mono">a = {currentData.pooled_params?.a.toFixed(4)}, Th = {currentData.pooled_params?.h.toFixed(4)}</td>
                <td className="py-3 px-3 font-mono">{currentData.pooled_params?.ss_resid.toFixed(3)}</td>
                <td className="py-3 px-3 font-mono">{currentData.pooled_params?.df}</td>
                <td className="py-3 px-3 font-mono">{currentData.pooled_params?.minus2ll.toFixed(2)}</td>
                <td className="py-3 px-3 text-[var(--text-muted)]">-</td>
                <td className="py-3 px-3 text-[var(--text-muted)]">-</td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-400">Unpooled Model (Separate curves per group)</td>
                <td className="py-3 px-3 font-mono">{currentData.k_groups} independent pairs (a, Th)</td>
                <td className="py-3 px-3 font-mono">{currentData.unpooled_total?.ss_resid.toFixed(3)}</td>
                <td className="py-3 px-3 font-mono">{currentData.unpooled_total?.df}</td>
                <td className="py-3 px-3 font-mono">{currentData.unpooled_total?.minus2ll.toFixed(2)}</td>
                <td className="py-3 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">{fStat.toFixed(3)}</td>
                <td className="py-3 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {pValF < 0.0001 ? pValF.toExponential(3) : pValF.toFixed(4)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPH: Pooled vs Unpooled Overlaid Curves */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span>Pooled Common Curve vs Separate Individual Curves Overlay</span>
          </h3>
          <span className="text-xs text-[var(--text-muted)] font-mono">
            White/Black Dashed Line = Pooled Model
          </span>
        </div>
        <div className="w-full">
          <Plot
            data={traces}
            layout={{
              autosize: true,
              height: 480,
              margin: { l: 60, r: 30, t: 30, b: 60 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Prey Density (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Prey Consumed (Nₑ)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' },
              hovermode: 'closest'
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};
